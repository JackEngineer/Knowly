#!/usr/bin/env python3
"""只读 DB、实时调用 Ollama，保存距离实验和两组相同查询的计划。"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import json
import math
from pathlib import Path
import subprocess
import urllib.request

ROOT = Path(__file__).resolve().parents[3]
EXP_DIR = Path(__file__).resolve().parent
SOURCE_DIR = ROOT / 'lessons/13-chunking-basics/实验/原件'
DOCKER_CONTEXT = 'colima-knowly-weknora'
PG_CONTAINER = 'WeKnora-postgres'
KB_ID = 'd6174fa2-40fb-422a-877a-4b74f660789b'
OLLAMA_BASE = 'http://127.0.0.1:11434'
EMBED_MODEL = 'qwen3-embedding:0.6b'
QUERY_TEXT = '附件没提前下载，飞机上没网还能打开吗？'
SCALED_ROW_ID = 54
SCALE_FACTOR = 3.0
OPERATORS = {'cosine': '<=>', 'dot_product': '<#>', 'l2': '<->'}


def run_psql(sql: str, extra_args: list[str] | None = None) -> str:
    # 服务端强制只读；距离实验用 VALUES，不建表、不写持久数据。
    cmd = ['docker', '--context', DOCKER_CONTEXT, 'exec', '-i',
           '-e', 'PGOPTIONS=-c default_transaction_read_only=on', PG_CONTAINER,
           'psql', '-X', '-qAt', '-U', 'weknora', '-d', 'WeKnora',
           '-v', 'ON_ERROR_STOP=1', *(extra_args or [])]
    res = subprocess.run(cmd, input=sql, text=True, capture_output=True, check=True)
    return res.stdout.strip()


def ollama(path: str, body: dict | None = None) -> dict:
    req = urllib.request.Request(
        OLLAMA_BASE + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers={'Content-Type': 'application/json'},
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.load(resp)


def vec_literal(vec: list[float]) -> str:
    # 保留 API 返回坐标；PostgreSQL vector 在输入时转为 float32。
    return '[' + ','.join(repr(x) for x in vec) + ']'


def distances(rows: list[dict], vectors: list[list[float]], query: list[float], scaled: bool) -> dict:
    values = ',\n'.join(
        f"({r['id']}, '{vec_literal([x * (SCALE_FACTOR if scaled and r['id'] == SCALED_ROW_ID else 1) for x in v])}'::vector(1024), "
        f"{SCALE_FACTOR if scaled and r['id'] == SCALED_ROW_ID else 1})"
        for r, v in zip(rows, vectors, strict=True)
    )
    q = f"'{vec_literal(query)}'::vector(1024)"
    # 两组实验共用同一指标和全量排序 SQL，距离由 pgvector 计算。
    return json.loads(run_psql(f"""
    WITH inputs(id, vec, scale_factor) AS (VALUES {values}), metrics AS (
      SELECT id, scale_factor, vector_norm(vec) AS l2_norm,
             vec <=> {q} AS cosine_distance,
             1 - (vec <=> {q}) AS cosine_similarity,
             vec <#> {q} AS neg_inner_product,
             -(vec <#> {q}) AS dot_product,
             vec <-> {q} AS l2_distance,
             power(vec <-> {q}, 2) AS l2_distance_sq,
             2 * (vec <=> {q}) AS two_times_cosine_dist
      FROM inputs
    )
    SELECT jsonb_build_object(
      'metrics', (SELECT jsonb_agg(row_to_json(m) ORDER BY cosine_distance, id) FROM metrics m),
      'rankings', jsonb_build_object(
        'cosine', (SELECT jsonb_agg(id ORDER BY cosine_distance, id) FROM metrics),
        'dot_product', (SELECT jsonb_agg(id ORDER BY neg_inner_product, id) FROM metrics),
        'l2', (SELECT jsonb_agg(id ORDER BY l2_distance, id) FROM metrics)
      )
    );
    """))


def explain_operator(op: str, query: list[float], force_seqscan_off: bool) -> dict:
    query_sql = f"""SELECT id
FROM public.embeddings
WHERE dimension = 1024
ORDER BY (embedding::halfvec(1024)) {op} '{vec_literal(query)}'::halfvec(1024)
LIMIT 3;"""
    # 两段 JSON 来自同一个只读事务；正常组不覆盖服务器的 enable_seqscan。
    raw = run_psql(f"""
    BEGIN READ ONLY;
    {'SET LOCAL enable_seqscan = off;' if force_seqscan_off else ''}
    SELECT jsonb_object_agg(name, setting) FROM pg_settings
    WHERE name IN ('enable_seqscan', 'enable_indexscan', 'enable_bitmapscan',
                   'enable_sort', 'work_mem', 'max_parallel_workers_per_gather',
                   'transaction_read_only', 'default_transaction_read_only');
    EXPLAIN (FORMAT JSON, COSTS OFF, SETTINGS ON) {query_sql}
    ROLLBACK;
    """)
    decoder = json.JSONDecoder()
    settings, end = decoder.raw_decode(raw)
    plan = json.loads(raw[end:].strip())[0]

    def nodes(node: dict) -> list[dict]:
        return [{k: node[k] for k in ('Node Type', 'Relation Name', 'Index Name') if k in node}] + [
            item for child in node.get('Plans', []) for item in nodes(child)]

    plan_nodes = nodes(plan['Plan'])
    return {
        'operator': op, 'query_sql': query_sql, 'settings': settings,
        'uses_hnsw_index': any(n.get('Index Name') == 'embeddings_embedding_idx_1024' for n in plan_nodes),
        'uses_seq_scan': any(n['Node Type'] == 'Seq Scan' for n in plan_nodes),
        'plan_nodes': plan_nodes, 'explain_json': plan,
    }


def main() -> None:
    base = json.loads(run_psql((EXP_DIR / '核对距离与索引.sql').read_text(), ['-v', f'kb_id={KB_ID}']))
    rows = base['rows']
    if len(rows) != 6 or {r['id'] for r in rows} != set(range(51, 57)):
        raise ValueError('本课预期 51–56 号六条记录，拒绝使用其他数据')
    # 验证本次实际用到的文本，不能只验证没有送进模型的 chunk_content。
    sources = {}
    for row in rows:
        path = SOURCE_DIR / row['knowledge_title']
        source = path.read_text()
        if source[row['start_at']:row['end_at']] != row['chunk_content']:
            raise ValueError(f"原件切片不符：{row['id']}")
        if row['indexed_text'] != row['knowledge_title'] + '\n' + row['chunk_content'].strip():
            raise ValueError(f"实际向量输入不符：{row['id']}")
        sources[row['knowledge_title']] = hashlib.sha256(path.read_bytes()).hexdigest()
        if hashlib.sha256(row['stored_vector_text'].encode()).hexdigest() != row['vector_sha256']:
            raise ValueError(f"存量向量摘要不符：{row['id']}")
    tags = ollama('/api/tags')
    model = next(m for m in tags['models'] if m['name'] == EMBED_MODEL)
    request = {'model': EMBED_MODEL, 'input': [QUERY_TEXT] + [r['indexed_text'] for r in rows], 'truncate': False}
    embedded = ollama('/api/embed', request)
    vectors = embedded['embeddings']
    if len(vectors) != 7 or any(len(v) != 1024 or not all(math.isfinite(x) for x in v) for v in vectors):
        raise ValueError('Ollama 返回向量数量、维数或数值不符')
    if any(abs(math.sqrt(sum(x*x for x in v)) - 1) > 1e-5 for v in vectors):
        raise ValueError('本实验要求 API 输出近似单位向量，不自行补做归一化')
    normalized = distances(rows, vectors[1:], vectors[0], False)
    unnormalized = distances(rows, vectors[1:], vectors[0], True)
    unnormalized.update(scaled_row_id=SCALED_ROW_ID, scale_factor=SCALE_FACTOR)
    plans = {
        group: {name: explain_operator(op, vectors[0], forced) for name, op in OPERATORS.items()}
        for group, forced in [('normal_settings', False), ('enable_seqscan_off', True)]
    }
    # 回读同一批存量数据，确认实验前后文本、向量和索引定义未变。
    after = json.loads(run_psql((EXP_DIR / '核对距离与索引.sql').read_text(), ['-v', f'kb_id={KB_ID}']))
    if after != base:
        raise ValueError('实验期间 DB 快照发生变化，拒绝保存混合证据')
    # 保存 API 原始输入、坐标、数据库原存向量，离线测试可独立重算。
    inputs = {
        'request': request, 'response_model': embedded['model'],
        'query': vectors[0],
        'rows': [{'id': row['id'], 'vector': vec, 'stored_vector_text': row.pop('stored_vector_text')}
                 for row, vec in zip(rows, vectors[1:], strict=True)],
    }
    inputs_bytes = (json.dumps(inputs, ensure_ascii=False, indent=2) + '\n').encode()
    input_path = EXP_DIR / '向量输入.json'
    image = subprocess.run(['docker', '--context', DOCKER_CONTEXT, 'inspect', '--format', '{{.Config.Image}}', PG_CONTAINER], capture_output=True, text=True, check=True).stdout.strip()
    result = {
        'recorded_at': datetime.now(timezone(timedelta(hours=8))).isoformat(timespec='seconds'),
        'postgres_image': image,
        'knowledge_base_id': KB_ID, 'embed_model': EMBED_MODEL,
        'ollama_version': ollama('/api/version')['version'], 'model_digest': model['digest'],
        'query_text': QUERY_TEXT, 'query_dim': len(vectors[0]),
        'query_l2_norm': math.sqrt(sum(x*x for x in vectors[0])),
        'distance_input': 'Ollama 实时重算的 float32 向量；未手动归一化；不是 DB 中存储的 halfvec',
        'plan_scope': '真实 public.embeddings 全表，dimension=1024，LIMIT 3；不加知识库过滤；仅 EXPLAIN，非性能测量或召回率实验',
        'source_sha256': sources,
        'vector_input_file': input_path.name, 'vector_input_sha256': hashlib.sha256(inputs_bytes).hexdigest(),
        'postgres_version': base['postgres_version'], 'pgvector_version': base['pgvector_version'],
        'database_snapshot_unchanged': True,
        'table_counts': base['table_counts'], 'hnsw_index_1024': base['hnsw_index_1024'],
        'stored_halfvec_rows': rows,
        'normalized_experiment': normalized, 'unnormalized_experiment': unnormalized,
        'index_operator_match_experiment': plans,
    }
    input_path.write_bytes(inputs_bytes)
    (EXP_DIR / '实验回读.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print('归一化排名:', normalized['rankings'])
    print('54号放大3倍排名:', unnormalized['rankings'])
    for group, items in plans.items():
        print(group, {name: [n['Node Type'] for n in p['plan_nodes']] for name, p in items.items()})


if __name__ == '__main__':
    main()
