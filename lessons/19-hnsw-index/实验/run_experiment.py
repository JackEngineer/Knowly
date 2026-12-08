#!/usr/bin/env python3
"""第 19 课实测：在真实 PostgreSQL 17 + pgvector 0.8.4 上拆解 HNSW 索引内部结构与参数代价。

实测维度：
1. 精确全表扫描 vs HNSW（m=16, ef_construction=64）：耗时与数据页读取（Local Hit Blocks）对比；
2. 4 组 HNSW 图参数对照（m=4/ef_c=16、m=8/ef_c=32、m=16/ef_c=64、m=32/ef_c=128）：
   建索引耗时、索引磁盘体积、30 次查询中位延迟（固定 ef_search=40）、Recall@10 与最差单次召回；
3. maintenance_work_mem 爆内存实测：16MB（触发 pgvector 真实 NOTICE 警告并溢写）vs 256MB 建索引耗时对比；
4. 真实问句回查原件核对。

安全边界：
- 绝不修改 public.embeddings 或任何持久表；
- 所有 20,000 条基准测试均在会话级 TEMP TABLE 内完成，会话结束自动销毁。
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import json
import math
from pathlib import Path
import random
import re
import statistics
import subprocess
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[3]
EXP_DIR = Path(__file__).resolve().parent
SOURCE_DIR = ROOT / "lessons/13-chunking-basics/实验/原件"
DOCKER_CONTEXT = "colima-knowly-weknora"
PG_CONTAINER = "WeKnora-postgres"
KB_ID = "d6174fa2-40fb-422a-877a-4b74f660789b"
OLLAMA_BASE = "http://127.0.0.1:11434"
EMBED_MODEL = "qwen3-embedding:0.6b"
QUERY_TEXT = "附件没提前下载，飞机上没网还能打开吗？"
SEED = 20261208
TOTAL_VECTORS = 20000
DIM = 1024
TOP_K = 10
BENCH_QUERIES = 30
DEFAULT_EF_SEARCH = 40

INDEX_CONFIGS = [
    {"label": "m4_efc16", "m": 4, "ef_construction": 16},
    {"label": "m8_efc32", "m": 8, "ef_construction": 32},
    {"label": "m16_efc64", "m": 16, "ef_construction": 64},
    {"label": "m32_efc128", "m": 32, "ef_construction": 128},
]


def run_psql(sql: str, readonly: bool = True) -> tuple[str, str]:
    env_args = ["-e", "PGOPTIONS=-c default_transaction_read_only=on"] if readonly else []
    cmd = [
        "docker", "--context", DOCKER_CONTEXT, "exec", "-i",
        *env_args, PG_CONTAINER,
        "psql", "-X", "-qAt", "-U", "weknora", "-d", "WeKnora",
        "-v", "ON_ERROR_STOP=1",
    ]
    res = subprocess.run(cmd, input=sql, text=True, capture_output=True, check=True)
    return res.stdout.strip(), res.stderr.strip()


def ollama(path: str, body: dict | None = None) -> dict:
    req = urllib.request.Request(
        OLLAMA_BASE + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.load(resp)


def normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(x * x for x in vec))
    return [x / norm for x in vec]


def vec_literal(vec: list[float]) -> str:
    return "[" + ",".join(f"{x:.6f}" for x in vec) + "]"


def fetch_base_rows() -> dict:
    sql = f"""
    SELECT jsonb_build_object(
      'pg_version', version(),
      'pgvector_version', (SELECT extversion FROM pg_extension WHERE extname = 'vector'),
      'total_1024_rows', (SELECT count(*) FROM public.embeddings WHERE dimension = 1024),
      'rows', (
        SELECT jsonb_agg(jsonb_build_object(
          'id', e.id,
          'knowledge_title', k.title,
          'chunk_index', c.chunk_index,
          'start_at', c.start_at,
          'end_at', c.end_at,
          'chunk_content', c.content,
          'indexed_text', e.content
        ) ORDER BY e.id)
        FROM public.embeddings e
        JOIN public.chunks c ON c.id = e.chunk_id
        JOIN public.knowledges k ON k.id = e.knowledge_id
        WHERE e.knowledge_id IN (
          SELECT id FROM public.knowledges WHERE knowledge_base_id = '{KB_ID}'
        )
      )
    );
    """
    stdout, _ = run_psql(sql, readonly=True)
    return json.loads(stdout)


def build_synthetic_dataset(real_rows: list[dict], real_vecs: list[list[float]], query_vec: list[float]):
    """复用第 18 课同源固定种子，生成 20,000 条 1024 维单位向量 + 30 条评测查询。"""
    rng = random.Random(SEED)
    num_clusters = 60
    centers = [normalize([rng.gauss(0.0, 1.0) for _ in range(DIM)]) for _ in range(num_clusters)]

    records: list[tuple[int, str, list[float]]] = []
    for row, vec in zip(real_rows, real_vecs, strict=True):
        records.append((int(row["id"]), "kb_offline", vec))

    extra_count = TOTAL_VECTORS - len(real_rows)
    for i in range(extra_count):
        rid = 10001 + i
        if i < 194:
            source_group = "kb_offline"
            base = real_vecs[i % len(real_vecs)]
            noise_scale = 0.045 + (i % 10) * 0.004
        elif i < 194 + 300:
            source_group = "kb_archive"
            base = query_vec if i % 2 == 0 else real_vecs[i % len(real_vecs)]
            noise_scale = 0.032 + (i % 15) * 0.003
        else:
            source_group = "kb_archive"
            base = centers[i % num_clusters]
            noise_scale = 0.055
        vec = normalize([b + rng.gauss(0.0, noise_scale) for b in base])
        records.append((rid, source_group, vec))

    bench_queries: list[list[float]] = []
    for q_idx in range(BENCH_QUERIES):
        base = centers[(q_idx * 2) % num_clusters]
        q = normalize([b + rng.gauss(0.0, 0.06) for b in base])
        bench_queries.append(q)

    return records, bench_queries


def parse_sections(raw_out: str) -> dict[str, str]:
    sections: dict[str, list[str]] = {}
    current_key: str | None = None
    for line in raw_out.splitlines():
        if line.startswith("@@") and line.endswith("@@") and len(line) > 4:
            current_key = line[2:-2]
            sections[current_key] = []
        elif current_key is not None:
            sections[current_key].append(line)
    return {k: "\n".join(v).strip() for k, v in sections.items()}


def sum_buffers(plan_node: dict) -> int:
    total = (
        int(plan_node.get("Shared Hit Blocks", 0))
        + int(plan_node.get("Shared Read Blocks", 0))
        + int(plan_node.get("Local Hit Blocks", 0))
        + int(plan_node.get("Local Read Blocks", 0))
    )
    for child in plan_node.get("Plans", []):
        total += sum_buffers(child)
    return total


def run_hnsw_benchmark(
    records: list[tuple[int, str, list[float]]],
    query_vec: list[float],
    bench_queries: list[list[float]],
) -> dict:
    with tempfile.TemporaryDirectory(prefix="knowly-19-exp-") as tmp:
        tsv_path = Path(tmp) / "bench_vectors.tsv"
        with tsv_path.open("w", encoding="utf-8") as f:
            for rid, grp, vec in records:
                f.write(f"{rid}\t{grp}\t{vec_literal(vec)}\n")

        subprocess.run(
            ["docker", "--context", DOCKER_CONTEXT, "cp", str(tsv_path), f"{PG_CONTAINER}:/tmp/knowly19_bench.tsv"],
            check=True,
        )

        q_real_lit = vec_literal(query_vec)
        sql_lines = [
            "\\set ON_ERROR_STOP on",
            "\\pset tuples_only on",
            "\\pset format unaligned",
            "SET max_parallel_maintenance_workers = 0;",
            "SET maintenance_work_mem = '256MB';",
            "CREATE TEMP TABLE bench_vectors (id int PRIMARY KEY, source_group text NOT NULL, vec halfvec(1024) NOT NULL);",
            "COPY bench_vectors (id, source_group, vec) FROM '/tmp/knowly19_bench.tsv';",
            "ANALYZE bench_vectors;",
            "SELECT '@@TABLE_SIZE_BYTES@@';",
            "SELECT pg_table_size('bench_vectors')::text;",
            # 1) 精确搜索基线（30 条查询 + 真实问句）
            "SET enable_indexscan = off;",
            "SET enable_bitmapscan = off;",
            "SET enable_seqscan = on;",
            "SELECT '@@REAL_EXACT_ROWS@@';",
            f"SELECT jsonb_agg(jsonb_build_object('id', id, 'source_group', source_group, 'dist', dist) ORDER BY dist, id) FROM ("
            f"SELECT id, source_group, vec <=> '{q_real_lit}'::halfvec(1024) AS dist FROM bench_vectors "
            f"ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
        ]
        for qi, qv in enumerate(bench_queries):
            ql = vec_literal(qv)
            sql_lines.append(f"SELECT '@@EXACT_IDS_{qi}@@';")
            sql_lines.append(
                f"SELECT jsonb_agg(id) FROM (SELECT id FROM bench_vectors ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K}) t;"
            )
            sql_lines.append(f"SELECT '@@EXACT_PLAN_{qi}@@';")
            sql_lines.append(
                f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT id FROM bench_vectors ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K};"
            )

        # 2) 4 组 HNSW 图参数实测（逐一建索引、测体积、测 30 条查询延迟/buffers/召回，再删索引）
        for cfg in INDEX_CONFIGS:
            label = cfg["label"]
            m_val = cfg["m"]
            efc_val = cfg["ef_construction"]
            sql_lines.extend([
                "SET maintenance_work_mem = '256MB';",
                f"SELECT '@@BUILD_START_{label}@@';",
                "SELECT extract(epoch FROM clock_timestamp())::text;",
                f"CREATE INDEX idx_{label} ON bench_vectors USING hnsw (vec halfvec_cosine_ops) WITH (m = {m_val}, ef_construction = {efc_val});",
                f"SELECT '@@BUILD_END_{label}@@';",
                "SELECT extract(epoch FROM clock_timestamp())::text;",
                f"SELECT '@@IDX_SIZE_{label}@@';",
                f"SELECT pg_relation_size('idx_{label}')::text;",
                "ANALYZE bench_vectors;",
                "SET enable_indexscan = on;",
                "SET enable_bitmapscan = on;",
                "SET enable_seqscan = off;",
                f"SET hnsw.ef_search = {DEFAULT_EF_SEARCH};",
            ])
            if label == "m16_efc64":
                sql_lines.append("SELECT '@@REAL_HNSW_M16_ROWS@@';")
                sql_lines.append(
                    f"SELECT jsonb_agg(jsonb_build_object('id', id, 'source_group', source_group, 'dist', dist) ORDER BY dist, id) FROM ("
                    f"SELECT id, source_group, vec <=> '{q_real_lit}'::halfvec(1024) AS dist FROM bench_vectors "
                    f"ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;"
                )
            for qi, qv in enumerate(bench_queries):
                ql = vec_literal(qv)
                sql_lines.append(f"SELECT '@@ANN_IDS_{label}_{qi}@@';")
                sql_lines.append(
                    f"SELECT jsonb_agg(id) FROM (SELECT id FROM bench_vectors ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K}) t;"
                )
                sql_lines.append(f"SELECT '@@ANN_PLAN_{label}_{qi}@@';")
                sql_lines.append(
                    f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT id FROM bench_vectors ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K};"
                )
            sql_lines.append(f"DROP INDEX idx_{label};")

        # 3) maintenance_work_mem 爆内存实测：16MB vs 256MB（同样建 m=16, ef_construction=64）
        sql_lines.extend([
            "SET maintenance_work_mem = '16MB';",
            "SELECT '@@MEM16_START@@';",
            "SELECT extract(epoch FROM clock_timestamp())::text;",
            "CREATE INDEX idx_mem16 ON bench_vectors USING hnsw (vec halfvec_cosine_ops) WITH (m = 16, ef_construction = 64);",
            "SELECT '@@MEM16_END@@';",
            "SELECT extract(epoch FROM clock_timestamp())::text;",
            "DROP INDEX idx_mem16;",
        ])

        script = "\n".join(sql_lines) + "\n"
        try:
            stdout, stderr = run_psql(script, readonly=False)
        finally:
            subprocess.run(
                ["docker", "--context", DOCKER_CONTEXT, "exec", PG_CONTAINER, "rm", "-f", "/tmp/knowly19_bench.tsv"],
                check=False,
            )

    sec = parse_sections(stdout)

    # 解析精确搜索基线
    exact_ids: list[list[int]] = []
    exact_times: list[float] = []
    exact_buffers: list[int] = []
    for qi in range(BENCH_QUERIES):
        exact_ids.append(json.loads(sec[f"EXACT_IDS_{qi}"]))
        plan = json.loads(sec[f"EXACT_PLAN_{qi}"])[0]
        exact_times.append(float(plan["Execution Time"]))
        exact_buffers.append(sum_buffers(plan["Plan"]))

    # 解析 4 组 HNSW 配置
    configs_result = []
    for cfg in INDEX_CONFIGS:
        label = cfg["label"]
        build_sec = round(float(sec[f"BUILD_END_{label}"]) - float(sec[f"BUILD_START_{label}"]), 3)
        idx_bytes = int(sec[f"IDX_SIZE_{label}"])
        idx_mb = round(idx_bytes / (1024 * 1024), 2)
        times: list[float] = []
        buffers: list[int] = []
        recalls: list[float] = []
        perfect_count = 0
        zero_count = 0
        for qi in range(BENCH_QUERIES):
            ann_ids = json.loads(sec[f"ANN_IDS_{label}_{qi}"])
            plan = json.loads(sec[f"ANN_PLAN_{label}_{qi}"])[0]
            times.append(float(plan["Execution Time"]))
            buffers.append(sum_buffers(plan["Plan"]))
            hit = len(set(ann_ids) & set(exact_ids[qi]))
            r = hit / TOP_K
            recalls.append(r)
            if hit == TOP_K:
                perfect_count += 1
            if hit == 0:
                zero_count += 1
        configs_result.append({
            "label": label,
            "m": cfg["m"],
            "ef_construction": cfg["ef_construction"],
            "ef_search": DEFAULT_EF_SEARCH,
            "build_seconds": build_sec,
            "index_size_bytes": idx_bytes,
            "index_size_mb": idx_mb,
            "median_query_ms": round(statistics.median(times), 3),
            "p95_query_ms": round(sorted(times)[int(len(times) * 0.95) - 1], 3),
            "median_buffers_blocks": int(statistics.median(buffers)),
            "avg_recall_at_10": round(statistics.mean(recalls), 4),
            "min_recall_at_10": round(min(recalls), 4),
            "perfect_queries": perfect_count,
            "zero_recall_queries": zero_count,
        })

    # 解析 maintenance_work_mem = 16MB 爆内存耗时与真实 NOTICE
    mem16_sec = round(float(sec["MEM16_END"]) - float(sec["MEM16_START"]), 3)
    m16_256mb = next(c for c in configs_result if c["label"] == "m16_efc64")
    notice_lines = [line.strip() for line in stderr.splitlines() if "NOTICE:" in line or "DETAIL:" in line or "HINT:" in line]

    # 理论分层估算（pgvector 使用 mL = 1 / ln(m)）
    layer_dist = {}
    for m_val in (4, 8, 16, 32):
        ml = 1.0 / math.log(m_val)
        # 20,000 个节点期望每层节点数 P(level >= L) = exp(-L / ml) = m^(-L)
        layers = []
        lvl = 0
        while True:
            expected = TOTAL_VECTORS * (m_val ** (-lvl))
            if expected < 0.5 and lvl > 0:
                break
            layers.append({"layer": lvl, "expected_nodes": round(expected, 1)})
            lvl += 1
        layer_dist[f"m={m_val}"] = {"mL": round(ml, 4), "layers": layers}

    return {
        "table_size_bytes": int(sec["TABLE_SIZE_BYTES"]),
        "table_size_mb": round(int(sec["TABLE_SIZE_BYTES"]) / (1024 * 1024), 2),
        "exact_baseline": {
            "median_query_ms": round(statistics.median(exact_times), 3),
            "median_buffers_blocks": int(statistics.median(exact_buffers)),
        },
        "hnsw_configs": configs_result,
        "maintenance_work_mem_test": {
            "m": 16,
            "ef_construction": 64,
            "mem_256mb_build_seconds": m16_256mb["build_seconds"],
            "mem_16mb_build_seconds": mem16_sec,
            "slowdown_ratio": round(mem16_sec / m16_256mb["build_seconds"], 2) if m16_256mb["build_seconds"] > 0 else None,
            "pg_notices": notice_lines,
        },
        "layer_distribution_model": layer_dist,
        "real_query_exact_top10": json.loads(sec["REAL_EXACT_ROWS"]),
        "real_query_hnsw_m16_top10": json.loads(sec["REAL_HNSW_M16_ROWS"]),
    }


def main() -> int:
    print("1. 读取真实 PostgreSQL + pgvector 知识库记录...")
    base = fetch_base_rows()
    real_rows = base["rows"]
    print(f"   PG: {base['pg_version'].split(',')[0]} | pgvector: {base['pgvector_version']} | 真实文档切片: {len(real_rows)}")

    print("2. 调用本机 Ollama qwen3-embedding:0.6b 生成真实文档与查询向量...")
    texts = [QUERY_TEXT] + [r["indexed_text"] for r in real_rows]
    emb_resp = ollama("/api/embed", {"model": EMBED_MODEL, "input": texts})
    all_vecs = [normalize(v) for v in emb_resp["embeddings"]]
    query_vec = all_vecs[0]
    real_vecs = all_vecs[1:]

    print(f"3. 构造 {TOTAL_VECTORS} 条 1024 维基准测试集（种子 {SEED}）...")
    records, bench_queries = build_synthetic_dataset(real_rows, real_vecs, query_vec)

    print("4. 在会话级 TEMP TABLE 内运行 4 组 HNSW 参数 + maintenance_work_mem 爆内存实测...")
    bench = run_hnsw_benchmark(records, query_vec, bench_queries)

    # 读取 56 号原文做校验
    offline_row = next((r for r in real_rows if int(r["id"]) == 56), real_rows[0])
    source_files = sorted(SOURCE_DIR.glob("*.txt"))
    source_sha = {}
    for sf in source_files:
        source_sha[sf.name] = hashlib.sha256(sf.read_bytes()).hexdigest()[:16]

    tz = timezone(timedelta(hours=8))
    output = {
        "generated_at": datetime.now(tz).isoformat(timespec="seconds"),
        "environment": {
            "pg_version": base["pg_version"],
            "pgvector_version": base["pgvector_version"],
            "embed_model": EMBED_MODEL,
            "total_vectors": TOTAL_VECTORS,
            "dimension": DIM,
            "storage_type": "halfvec(1024)",
            "seed": SEED,
            "bench_queries": BENCH_QUERIES,
            "default_ef_search": DEFAULT_EF_SEARCH,
        },
        "source_files_sha256_prefix": source_sha,
        "query_text": QUERY_TEXT,
        "offline_manual_row": offline_row,
        "benchmark": bench,
    }

    out_path = EXP_DIR / "实验回读.json"
    out_path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n实测完成，已写入：{out_path}")
    print("\n=== 核心实测汇总 ===")
    eb = bench["exact_baseline"]
    print(f"精确全表扫描: 中位耗时 {eb['median_query_ms']} ms | 读页 {eb['median_buffers_blocks']} blocks | 表体积 {bench['table_size_mb']} MB")
    for c in bench["hnsw_configs"]:
        speedup = round(eb["median_query_ms"] / c["median_query_ms"], 1)
        print(
            f"HNSW m={c['m']:2d}, ef_c={c['ef_construction']:3d} | "
            f"建索引 {c['build_seconds']:5.2f}s | 体积 {c['index_size_mb']:5.1f} MB | "
            f"查询 {c['median_query_ms']:.3f} ms ({speedup}x) | 读页 {c['median_buffers_blocks']:4d} blocks | "
            f"Recall@10={c['avg_recall_at_10']*100:5.1f}% (最差 {c['min_recall_at_10']*100:4.0f}%, 全中 {c['perfect_queries']}/30)"
        )
    mt = bench["maintenance_work_mem_test"]
    print(
        f"maintenance_work_mem 对照 (m=16, ef_c=64): "
        f"256MB={mt['mem_256mb_build_seconds']}s vs 16MB={mt['mem_16mb_build_seconds']}s (慢 {mt['slowdown_ratio']}x)"
    )
    for n in mt["pg_notices"]:
        print("  ", n)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
