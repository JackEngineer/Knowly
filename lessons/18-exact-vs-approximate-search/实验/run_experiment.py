#!/usr/bin/env python3
"""第 18 课实测：在真实 PostgreSQL 17 + pgvector 0.8.4 上对比精确搜索与近似搜索。

安全边界：
- 绝不修改 public.embeddings 或任何持久表；
- 20,000 条规模对照全部在会话级 TEMP TABLE 内完成，会话结束自动销毁。
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import json
import math
from pathlib import Path
import random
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
EF_SEARCH_LEVELS = [10, 20, 40, 100]


def run_psql(sql: str, readonly: bool = True) -> str:
    env_args = ["-e", "PGOPTIONS=-c default_transaction_read_only=on"] if readonly else []
    cmd = [
        "docker", "--context", DOCKER_CONTEXT, "exec", "-i",
        *env_args, PG_CONTAINER,
        "psql", "-X", "-qAt", "-U", "weknora", "-d", "WeKnora",
        "-v", "ON_ERROR_STOP=1",
    ]
    res = subprocess.run(cmd, input=sql, text=True, capture_output=True, check=True)
    return res.stdout.strip()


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
    return json.loads(run_psql(sql, readonly=True))


def build_synthetic_dataset(real_rows: list[dict], real_vecs: list[list[float]], query_vec: list[float]):
    """生成 19,994 条固定种子聚类分布的 1024 维单位向量 + 30 条测试查询向量。"""
    rng = random.Random(SEED)

    # 60 个主题中心（高维真实语料具有明显多主题聚簇特征）
    num_clusters = 60
    centers = []
    for _ in range(num_clusters):
        c = [rng.gauss(0.0, 1.0) for _ in range(DIM)]
        centers.append(normalize(c))

    records: list[tuple[int, str, list[float]]] = []
    for row, vec in zip(real_rows, real_vecs, strict=True):
        records.append((int(row["id"]), "kb_offline", vec))

    # 其余 19,994 条（ID 10001..29994）：194 条 kb_offline + 19,800 条 kb_archive
    extra_count = TOTAL_VECTORS - len(real_rows)
    for i in range(extra_count):
        rid = 10001 + i
        if i < 194:
            source_group = "kb_offline"
            # 一部分位于真实文档簇附近，模拟同知识库其他片段
            base = real_vecs[i % len(real_vecs)]
            noise_scale = 0.045 + (i % 10) * 0.004
        elif i < 194 + 300:
            # 300 条位于真实问句附近的近似干扰项（属于 kb_archive），制造真实检索竞争
            source_group = "kb_archive"
            base = query_vec if i % 2 == 0 else real_vecs[i % len(real_vecs)]
            noise_scale = 0.032 + (i % 15) * 0.003
        else:
            source_group = "kb_archive"
            base = centers[i % num_clusters]
            noise_scale = 0.055
        vec = normalize([b + rng.gauss(0.0, noise_scale) for b in base])
        records.append((rid, source_group, vec))

    # 30 条固定种子批量评测查询（从不同主题簇采样并加扰动）
    bench_queries: list[list[float]] = []
    for q_idx in range(BENCH_QUERIES):
        base = centers[(q_idx * 2) % num_clusters]
        q = normalize([b + rng.gauss(0.0, 0.06) for b in base])
        bench_queries.append(q)

    return records, bench_queries


def parse_explain_time_ms(plan_json: list[dict]) -> float:
    return float(plan_json[0]["Execution Time"])


def extract_plan_nodes(node: dict) -> list[dict]:
    cur = {k: node[k] for k in ("Node Type", "Relation Name", "Index Name", "Actual Rows") if k in node}
    return [cur] + [item for child in node.get("Plans", []) for item in extract_plan_nodes(child)]


def run_benchmark_session(
    records: list[tuple[int, str, list[float]]],
    query_vec: list[float],
    bench_queries: list[list[float]],
) -> dict:
    """在单次 PostgreSQL 会话内通过 TEMP TABLE 跑完全部实测并回传 JSON。"""
    with tempfile.TemporaryDirectory(prefix="knowly-18-exp-") as tmp:
        tmp_path = Path(tmp)
        tsv_path = tmp_path / "bench_vectors.tsv"
        with tsv_path.open("w", encoding="utf-8") as f:
            for rid, grp, vec in records:
                f.write(f"{rid}\t{grp}\t{vec_literal(vec)}\n")

        # 拷贝 TSV 到容器 /tmp 并执行单会话 SQL
        subprocess.run(
            ["docker", "--context", DOCKER_CONTEXT, "cp", str(tsv_path), f"{PG_CONTAINER}:/tmp/knowly18_bench.tsv"],
            check=True,
        )

        # 生成单会话测试脚本，输出标记分隔的结果段
        q_real_lit = vec_literal(query_vec)
        sql_lines = [
            "\\set ON_ERROR_STOP on",
            "\\pset tuples_only on",
            "\\pset format unaligned",
            # 1) 先测真实 54 条 public.embeddings 的精确全表扫描耗时（5 轮）
            "SET enable_indexscan = off;",
            "SET enable_bitmapscan = off;",
        ]
        for r in range(5):
            sql_lines.append(f"SELECT '@@SMALL_EXACT_{r}@@';")
            sql_lines.append(
                f"EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM public.embeddings WHERE dimension = 1024 "
                f"ORDER BY (embedding::halfvec(1024)) <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K};"
            )

        # 2) 创建会话级临时表并导入 20,000 条向量 + 建 HNSW 索引
        sql_lines.extend([
            "RESET ALL;",
            "CREATE TEMP TABLE bench_vectors (id int PRIMARY KEY, source_group text NOT NULL, vec halfvec(1024) NOT NULL);",
            "COPY bench_vectors (id, source_group, vec) FROM '/tmp/knowly18_bench.tsv';",
            "ANALYZE bench_vectors;",
            "SELECT '@@INDEX_BUILD_START@@';",
            "SELECT extract(epoch FROM clock_timestamp())::text;",
            "CREATE INDEX bench_hnsw_idx ON bench_vectors USING hnsw (vec halfvec_cosine_ops) WITH (m = 16, ef_construction = 64);",
            "SELECT '@@INDEX_BUILD_END@@';",
            "SELECT extract(epoch FROM clock_timestamp())::text;",
            "ANALYZE bench_vectors;",
        ])

        # 3) 真实问句：精确搜索（5 轮测耗时 + 取 Top-10）
        sql_lines.extend([
            "SET enable_indexscan = off;",
            "SET enable_bitmapscan = off;",
            "SET enable_seqscan = on;",
            "SELECT '@@REAL_EXACT_ROWS@@';",
            f"SELECT jsonb_agg(jsonb_build_object('id', id, 'source_group', source_group, 'dist', dist) ORDER BY dist, id) FROM ("
            f"SELECT id, source_group, vec <=> '{q_real_lit}'::halfvec(1024) AS dist FROM bench_vectors "
            f"ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
        ])
        for r in range(5):
            sql_lines.append(f"SELECT '@@REAL_EXACT_PLAN_{r}@@';")
            sql_lines.append(
                f"EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM bench_vectors "
                f"ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K};"
            )

        # 4) 真实问句：HNSW 近似搜索各档 ef_search
        sql_lines.extend([
            "SET enable_indexscan = on;",
            "SET enable_bitmapscan = on;",
            "SET enable_seqscan = off;",
        ])
        for ef in EF_SEARCH_LEVELS:
            sql_lines.append(f"SET hnsw.ef_search = {ef};")
            sql_lines.append(f"SELECT '@@REAL_ANN_ROWS_{ef}@@';")
            sql_lines.append(
                f"SELECT jsonb_agg(jsonb_build_object('id', id, 'source_group', source_group, 'dist', dist) ORDER BY dist, id) FROM ("
                f"SELECT id, source_group, vec <=> '{q_real_lit}'::halfvec(1024) AS dist FROM bench_vectors "
                f"ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;"
            )
            for r in range(5):
                sql_lines.append(f"SELECT '@@REAL_ANN_PLAN_{ef}_{r}@@';")
                sql_lines.append(
                    f"EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM bench_vectors "
                    f"ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K};"
                )

        # 5) 30 条批量查询：精确 vs HNSW 各档 ef_search（测 Recall@10 与中位耗时）
        sql_lines.extend([
            "SET enable_indexscan = off;",
            "SET enable_bitmapscan = off;",
            "SET enable_seqscan = on;",
        ])
        for qi, qv in enumerate(bench_queries):
            ql = vec_literal(qv)
            sql_lines.append(f"SELECT '@@Q_EXACT_IDS_{qi}@@';")
            sql_lines.append(
                f"SELECT jsonb_agg(id) FROM (SELECT id FROM bench_vectors ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K}) t;"
            )
            sql_lines.append(f"SELECT '@@Q_EXACT_PLAN_{qi}@@';")
            sql_lines.append(
                f"EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM bench_vectors ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K};"
            )

        sql_lines.extend([
            "SET enable_indexscan = on;",
            "SET enable_bitmapscan = on;",
            "SET enable_seqscan = off;",
        ])
        for ef in EF_SEARCH_LEVELS:
            sql_lines.append(f"SET hnsw.ef_search = {ef};")
            for qi, qv in enumerate(bench_queries):
                ql = vec_literal(qv)
                sql_lines.append(f"SELECT '@@Q_ANN_IDS_{ef}_{qi}@@';")
                sql_lines.append(
                    f"SELECT jsonb_agg(id) FROM (SELECT id FROM bench_vectors ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K}) t;"
                )
                sql_lines.append(f"SELECT '@@Q_ANN_PLAN_{ef}_{qi}@@';")
                sql_lines.append(
                    f"EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM bench_vectors ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K};"
                )

        # 6) 带来源过滤 WHERE source_group = 'kb_offline' 的后过滤陷阱对照
        sql_lines.extend([
            "RESET ALL;",
            "SET enable_indexscan = off;",
            "SET enable_bitmapscan = off;",
            "SET enable_seqscan = on;",
            "SELECT '@@FILTER_EXACT_ROWS@@';",
            f"SELECT jsonb_agg(jsonb_build_object('id', id, 'dist', dist) ORDER BY dist, id) FROM ("
            f"SELECT id, vec <=> '{q_real_lit}'::halfvec(1024) AS dist FROM bench_vectors "
            f"WHERE source_group = 'kb_offline' ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
            "SELECT '@@FILTER_EXACT_PLAN@@';",
            f"EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM bench_vectors "
            f"WHERE source_group = 'kb_offline' ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K};",
            # HNSW 默认关闭迭代扫描，ef_search = 10 / 40
            "SET enable_indexscan = on;",
            "SET enable_bitmapscan = on;",
            "SET enable_seqscan = off;",
            "SET hnsw.iterative_scan = off;",
            "SET hnsw.ef_search = 10;",
            "SELECT '@@FILTER_HNSW_OFF_EF10_ROWS@@';",
            f"SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'dist', dist) ORDER BY dist, id), '[]'::jsonb) FROM ("
            f"SELECT id, vec <=> '{q_real_lit}'::halfvec(1024) AS dist FROM bench_vectors "
            f"WHERE source_group = 'kb_offline' ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
            "SELECT '@@FILTER_HNSW_OFF_EF10_PLAN@@';",
            f"EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM bench_vectors "
            f"WHERE source_group = 'kb_offline' ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K};",
            "SET hnsw.ef_search = 40;",
            "SELECT '@@FILTER_HNSW_OFF_EF40_ROWS@@';",
            f"SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'dist', dist) ORDER BY dist, id), '[]'::jsonb) FROM ("
            f"SELECT id, vec <=> '{q_real_lit}'::halfvec(1024) AS dist FROM bench_vectors "
            f"WHERE source_group = 'kb_offline' ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
            # HNSW 开启严格顺序迭代扫描（pgvector 0.8 新特性）
            "SET hnsw.ef_search = 40;",
            "SET hnsw.iterative_scan = strict_order;",
            "SELECT '@@FILTER_HNSW_ITER_ROWS@@';",
            f"SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'dist', dist) ORDER BY dist, id), '[]'::jsonb) FROM ("
            f"SELECT id, vec <=> '{q_real_lit}'::halfvec(1024) AS dist FROM bench_vectors "
            f"WHERE source_group = 'kb_offline' ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
            "SELECT '@@FILTER_HNSW_ITER_PLAN@@';",
            f"EXPLAIN (ANALYZE, FORMAT JSON) SELECT id FROM bench_vectors "
            f"WHERE source_group = 'kb_offline' ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K};",
        ])

        script = "\n".join(sql_lines) + "\n"
        try:
            raw_out = run_psql(script, readonly=False)
        finally:
            subprocess.run(
                ["docker", "--context", DOCKER_CONTEXT, "exec", PG_CONTAINER, "rm", "-f", "/tmp/knowly18_bench.tsv"],
                check=False,
            )

    # 解析标记段
    sections: dict[str, str] = {}
    cur_key = None
    buf: list[str] = []
    for line in raw_out.splitlines():
        if line.startswith("@@") and line.endswith("@@"):
            if cur_key is not None:
                sections[cur_key] = "\n".join(buf).strip()
            cur_key = line[2:-2]
            buf = []
        else:
            buf.append(line)
    if cur_key is not None:
        sections[cur_key] = "\n".join(buf).strip()

    # 整理结果
    small_times = [parse_explain_time_ms(json.loads(sections[f"SMALL_EXACT_{r}"])) for r in range(5)]
    idx_build_sec = float(sections["INDEX_BUILD_END"]) - float(sections["INDEX_BUILD_START"])

    real_exact_rows = json.loads(sections["REAL_EXACT_ROWS"])
    real_exact_ids = [r["id"] for r in real_exact_rows]
    real_exact_plans = [json.loads(sections[f"REAL_EXACT_PLAN_{r}"]) for r in range(5)]
    real_exact_times = [parse_explain_time_ms(p) for p in real_exact_plans]

    real_ann = {}
    for ef in EF_SEARCH_LEVELS:
        ann_rows = json.loads(sections[f"REAL_ANN_ROWS_{ef}"])
        ann_ids = [r["id"] for r in ann_rows]
        ann_plans = [json.loads(sections[f"REAL_ANN_PLAN_{ef}_{r}"]) for r in range(5)]
        ann_times = [parse_explain_time_ms(p) for p in ann_plans]
        hits = len(set(ann_ids) & set(real_exact_ids))
        missed = [rid for rid in real_exact_ids if rid not in set(ann_ids)]
        real_ann[str(ef)] = {
            "ef_search": ef,
            "top_k_rows": ann_rows,
            "top_k_ids": ann_ids,
            "recall_at_10": hits / TOP_K,
            "missed_ids": missed,
            "median_ms": round(statistics.median(ann_times), 3),
            "times_ms": [round(t, 3) for t in ann_times],
            "plan_nodes": extract_plan_nodes(ann_plans[2][0]["Plan"]),
        }

    # 30 条批量查询统计
    q_exact_ids = [json.loads(sections[f"Q_EXACT_IDS_{qi}"]) for qi in range(BENCH_QUERIES)]
    q_exact_times = [parse_explain_time_ms(json.loads(sections[f"Q_EXACT_PLAN_{qi}"])) for qi in range(BENCH_QUERIES)]
    batch_exact_median = statistics.median(q_exact_times)

    batch_ann = {}
    for ef in EF_SEARCH_LEVELS:
        recalls = []
        times = []
        perfect_count = 0
        worst_case = None
        for qi in range(BENCH_QUERIES):
            ann_ids = json.loads(sections[f"Q_ANN_IDS_{ef}_{qi}"])
            t_ms = parse_explain_time_ms(json.loads(sections[f"Q_ANN_PLAN_{ef}_{qi}"]))
            exact_set = set(q_exact_ids[qi])
            hits = len(set(ann_ids) & exact_set)
            rec = hits / TOP_K
            recalls.append(rec)
            times.append(t_ms)
            if hits == TOP_K:
                perfect_count += 1
            if worst_case is None or rec < worst_case["recall_at_10"]:
                worst_case = {
                    "query_index": qi,
                    "recall_at_10": rec,
                    "exact_ids": q_exact_ids[qi],
                    "ann_ids": ann_ids,
                    "missed_ids": [x for x in q_exact_ids[qi] if x not in set(ann_ids)],
                }
        med_ms = statistics.median(times)
        batch_ann[str(ef)] = {
            "ef_search": ef,
            "avg_recall_at_10": round(statistics.mean(recalls), 4),
            "min_recall_at_10": round(min(recalls), 4),
            "perfect_queries": perfect_count,
            "total_queries": BENCH_QUERIES,
            "median_ms": round(med_ms, 3),
            "speedup_vs_exact": round(batch_exact_median / med_ms, 2),
            "worst_case": worst_case,
        }

    filter_exact_rows = json.loads(sections["FILTER_EXACT_ROWS"])
    filter_exact_ids = [r["id"] for r in filter_exact_rows]
    filter_off_ef10 = json.loads(sections["FILTER_HNSW_OFF_EF10_ROWS"])
    filter_off_ef40 = json.loads(sections["FILTER_HNSW_OFF_EF40_ROWS"])
    filter_iter = json.loads(sections["FILTER_HNSW_ITER_ROWS"])

    def filter_summary(rows_list: list[dict]) -> dict:
        ids = [r["id"] for r in rows_list]
        hits = len(set(ids) & set(filter_exact_ids))
        return {
            "returned_count": len(ids),
            "returned_ids": ids,
            "contains_row_56": 56 in ids,
            "recall_at_10": round(hits / TOP_K, 4),
            "missed_ids": [x for x in filter_exact_ids if x not in set(ids)],
        }

    return {
        "small_table_54_exact": {
            "rows": 54,
            "median_ms": round(statistics.median(small_times), 3),
            "times_ms": [round(t, 3) for t in small_times],
        },
        "index_build": {
            "total_vectors": TOTAL_VECTORS,
            "dim": DIM,
            "type": "halfvec(1024)",
            "index_params": {"m": 16, "ef_construction": 64, "ops": "halfvec_cosine_ops"},
            "build_seconds": round(idx_build_sec, 3),
        },
        "real_query_20k": {
            "exact": {
                "top_k_rows": real_exact_rows,
                "top_k_ids": real_exact_ids,
                "median_ms": round(statistics.median(real_exact_times), 3),
                "times_ms": [round(t, 3) for t in real_exact_times],
                "plan_nodes": extract_plan_nodes(real_exact_plans[2][0]["Plan"]),
            },
            "hnsw": real_ann,
        },
        "batch_30_queries_20k": {
            "exact": {
                "total_queries": BENCH_QUERIES,
                "median_ms": round(batch_exact_median, 3),
                "avg_ms": round(statistics.mean(q_exact_times), 3),
                "recall_at_10": 1.0,
            },
            "hnsw": batch_ann,
        },
        "filtered_search_1pct": {
            "filter_group": "kb_offline",
            "group_rows": 200,
            "total_rows": TOTAL_VECTORS,
            "selectivity": 200 / TOTAL_VECTORS,
            "exact": {
                "returned_count": len(filter_exact_ids),
                "returned_ids": filter_exact_ids,
                "contains_row_56": 56 in filter_exact_ids,
                "median_ms": round(parse_explain_time_ms(json.loads(sections["FILTER_EXACT_PLAN"])), 3),
            },
            "hnsw_off_ef10": {
                **filter_summary(filter_off_ef10),
                "median_ms": round(parse_explain_time_ms(json.loads(sections["FILTER_HNSW_OFF_EF10_PLAN"])), 3),
            },
            "hnsw_off_ef40": filter_summary(filter_off_ef40),
            "hnsw_iterative_strict_ef40": {
                **filter_summary(filter_iter),
                "median_ms": round(parse_explain_time_ms(json.loads(sections["FILTER_HNSW_ITER_PLAN"])), 3),
            },
        },
    }


def main() -> None:
    base = fetch_base_rows()
    rows = base["rows"]
    if len(rows) != 6 or {r["id"] for r in rows} != set(range(51, 57)):
        raise ValueError("预期 51–56 号 6 条真实说明书记录")

    sources_sha = {}
    for row in rows:
        p = SOURCE_DIR / row["knowledge_title"]
        text = p.read_text(encoding="utf-8")
        if text[row["start_at"]:row["end_at"]] != row["chunk_content"]:
            raise ValueError(f"原件切片不符：{row['id']}")
        sources_sha[row["knowledge_title"]] = hashlib.sha256(p.read_bytes()).hexdigest()

    embedded = ollama("/api/embed", {
        "model": EMBED_MODEL,
        "input": [QUERY_TEXT] + [r["indexed_text"] for r in rows],
        "truncate": False,
    })
    vectors = embedded["embeddings"]
    query_vec, real_vecs = vectors[0], vectors[1:]

    records, bench_queries = build_synthetic_dataset(rows, real_vecs, query_vec)
    bench = run_benchmark_session(records, query_vec, bench_queries)

    # 确认实验后持久表行数未变
    after_count = int(run_psql("SELECT count(*) FROM public.embeddings WHERE dimension = 1024;", readonly=True))
    if after_count != base["total_1024_rows"]:
        raise RuntimeError(f"持久表行数变化：{base['total_1024_rows']} -> {after_count}")

    result = {
        "recorded_at": datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds"),
        "environment": {
            "pg_version": base["pg_version"],
            "pgvector_version": base["pgvector_version"],
            "embed_model": EMBED_MODEL,
            "query_text": QUERY_TEXT,
            "seed": SEED,
            "source_sha256": sources_sha,
            "persistent_table_rows_before": base["total_1024_rows"],
            "persistent_table_rows_after": after_count,
        },
        "real_rows_meta": [
            {
                "id": r["id"],
                "knowledge_title": r["knowledge_title"],
                "chunk_index": r["chunk_index"],
                "start_at": r["start_at"],
                "end_at": r["end_at"],
                "chunk_content": r["chunk_content"],
            }
            for r in rows
        ],
        "benchmark": bench,
    }

    out_file = EXP_DIR / "实验回读.json"
    out_file.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"已写入实测回读：{out_file}")
    print(json.dumps({
        "small_54_ms": bench["small_table_54_exact"]["median_ms"],
        "index_build_sec": bench["index_build"]["build_seconds"],
        "batch_exact_ms": bench["batch_30_queries_20k"]["exact"]["median_ms"],
        "batch_hnsw": {
            ef: {
                "avg_recall": v["avg_recall_at_10"],
                "min_recall": v["min_recall_at_10"],
                "median_ms": v["median_ms"],
                "speedup": v["speedup_vs_exact"],
            }
            for ef, v in bench["batch_30_queries_20k"]["hnsw"].items()
        },
        "filtered_1pct": {
            "exact_count": bench["filtered_search_1pct"]["exact"]["returned_count"],
            "hnsw_off_ef10_count": bench["filtered_search_1pct"]["hnsw_off_ef10"]["returned_count"],
            "hnsw_off_ef10_recall": bench["filtered_search_1pct"]["hnsw_off_ef10"]["recall_at_10"],
            "hnsw_off_ef10_has_56": bench["filtered_search_1pct"]["hnsw_off_ef10"]["contains_row_56"],
            "hnsw_off_ef40_count": bench["filtered_search_1pct"]["hnsw_off_ef40"]["returned_count"],
            "hnsw_off_ef40_recall": bench["filtered_search_1pct"]["hnsw_off_ef40"]["recall_at_10"],
            "hnsw_iter_count": bench["filtered_search_1pct"]["hnsw_iterative_strict_ef40"]["returned_count"],
            "hnsw_iter_recall": bench["filtered_search_1pct"]["hnsw_iterative_strict_ef40"]["recall_at_10"],
        },
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
