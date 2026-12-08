#!/usr/bin/env python3
"""第 20 课实测：在真实 PostgreSQL 17 + pgvector 0.8.4 上拆解 Metadata 元数据筛选与 HNSW 过滤陷阱。

实测维度：
1. 不加元数据过滤（纯 HNSW）：观察历史归档与废弃旧版如何污染 Top-10 召回；
2. 默认 HNSW + WHERE 后过滤（hnsw.iterative_scan = off）：
   在三档过滤选择性（20% 宽松、0.6% 严格、0.15% 极窄）下实测返回条数、空结果/欠召回次数、Recall@10 与延迟；
3. pgvector 0.8.4 迭代扫描（strict_order 与 relaxed_order）：
   同一张全局 HNSW 索引下，开启迭代扩搜后的返回条数、Recall@10、延迟与读页数；
4. Partial HNSW Index（部分索引）与 B-Tree / JSONB GIN 前置过滤精确回退对照：
   实测索引体积、建索引耗时、查询中位延迟、读页数与 Recall@10；
5. 真实问句「附件没提前下载，飞机上没网还能打开吗？」在各策略下的 Top-10 命中结果与 56 号原件核对。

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

# 三档典型元数据过滤条件（宽松 20%、严格 0.6%、极窄 0.15%）
FILTER_SCENARIOS = [
    {
        "key": "broad_20pct",
        "name": "宽松过滤（约 20%）",
        "where_sql": "status = 'active'",
    },
    {
        "key": "strict_0p6pct",
        "name": "严格过滤（0.6%）",
        "where_sql": "source_group = 'kb_offline' AND status = 'active'",
    },
    {
        "key": "narrow_0p15pct",
        "name": "极窄 JSONB 过滤（0.15%）",
        "where_sql": "source_group = 'kb_offline' AND status = 'active' AND tags @> '{\"verified\": true}'::jsonb",
    },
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


def build_metadata_dataset(
    real_rows: list[dict],
    real_vecs: list[list[float]],
    query_vec: list[float],
):
    """构造 20,000 条带真实元数据字段的 1024 维向量集 + 30 条评测查询。

    元数据分布：
    - kb_offline + active：共 120 条（0.6%），其中前 30 条带 tags.verified=true（0.15%，含 6 条真实 WeKnora 原件切片）
    - kb_offline + deprecated：共 80 条（0.4%，模拟同源旧版废弃文档）
    - kb_archive + active：共 3,880 条（19.4%，使 status='active' 总计恰好 4,000 条 = 20.0%）
    - kb_archive + deprecated：共 15,920 条（79.6%，含围绕真实问句与评测簇的历史旧版近邻干扰）
    """
    rng = random.Random(SEED)
    num_clusters = 30
    centers = [normalize([rng.gauss(0.0, 1.0) for _ in range(DIM)]) for _ in range(num_clusters)]

    # 记录结构: (id, source_group, status, doc_year, tags_json, vec)
    records: list[tuple[int, str, str, int, str, list[float]]] = []

    # 1) 6 条真实 WeKnora 切片：kb_offline + active + 2026 + verified=true
    for row, vec in zip(real_rows, real_vecs, strict=True):
        module = "offline" if "离线" in row["knowledge_title"] else "notes"
        tags = json.dumps({"module": module, "verified": True, "lang": "zh"}, ensure_ascii=False)
        records.append((int(row["id"]), "kb_offline", "active", 2026, tags, vec))

    # 2) 补齐 24 条 kb_offline + active + verified=true（共 30 条，占 0.15%）
    # 分布在 30 个评测簇中，让每条评测查询在极窄过滤下都能找到有效候选，同时周围有大量非目标干扰
    next_id = 10001
    for i in range(24):
        c_idx = i % num_clusters
        base = centers[c_idx]
        # 略带偏移（noise=0.075），而干扰旧文档更靠近簇中心（noise=0.045），还原“旧稿占近邻”的真实生产痛点
        vec = normalize([b + rng.gauss(0.0, 0.075) for b in base])
        tags = json.dumps({"module": f"mod_{c_idx % 6}", "verified": True, "lang": "zh"}, ensure_ascii=False)
        records.append((next_id, "kb_offline", "active", 2026, tags, vec))
        next_id += 1

    # 3) 90 条 kb_offline + active + verified=false（使 kb_offline + active 共 120 条 = 0.60%）
    for i in range(90):
        c_idx = i % num_clusters
        base = centers[c_idx]
        vec = normalize([b + rng.gauss(0.0, 0.072) for b in base])
        tags = json.dumps({"module": f"mod_{c_idx % 6}", "verified": False, "lang": "zh"}, ensure_ascii=False)
        records.append((next_id, "kb_offline", "active", 2025, tags, vec))
        next_id += 1

    # 4) 80 条 kb_offline + deprecated（模拟同来源已废弃旧版）
    for i in range(80):
        base = query_vec if i < 25 else centers[i % num_clusters]
        noise = 0.025 + (i % 8) * 0.003 if i < 25 else 0.05
        vec = normalize([b + rng.gauss(0.0, noise) for b in base])
        tags = json.dumps({"module": "offline", "verified": False, "legacy": True}, ensure_ascii=False)
        records.append((next_id, "kb_offline", "deprecated", 2023, tags, vec))
        next_id += 1

    # 5) 3,880 条 kb_archive + active（使全局 status='active' 共 4,000 条 = 20.0%）
    for i in range(3880):
        if i < 60:
            # 围绕真实问句的“其他部门有效归档”干扰（语义极近，但 source_group 不对）
            base = query_vec
            noise = 0.022 + (i % 10) * 0.0025
        else:
            base = centers[i % num_clusters]
            noise = 0.052
        vec = normalize([b + rng.gauss(0.0, noise) for b in base])
        tags = json.dumps({"module": f"arch_{i % 8}", "verified": (i % 5 == 0), "lang": "zh"}, ensure_ascii=False)
        records.append((next_id, "kb_archive", "active", 2025, tags, vec))
        next_id += 1

    # 6) 剩余 15,920 条 kb_archive + deprecated（占 79.6%）
    remaining = TOTAL_VECTORS - len(records)
    for i in range(remaining):
        if i < 120:
            # 围绕真实问句的高相似历史废稿干扰（模拟旧版 FAQ / 过期工单霸榜）
            base = query_vec
            noise = 0.020 + (i % 12) * 0.002
        else:
            base = centers[i % num_clusters]
            # 簇中心附近密集分布的旧版干扰向量，HNSW 默认 ef_search=40 会先被它们填满
            noise = 0.044 + (i % 7) * 0.003
        vec = normalize([b + rng.gauss(0.0, noise) for b in base])
        tags = json.dumps({"module": f"old_{i % 10}", "verified": False, "legacy": True}, ensure_ascii=False)
        records.append((next_id, "kb_archive", "deprecated", 2023 + (i % 2), tags, vec))
        next_id += 1

    assert len(records) == TOTAL_VECTORS

    # 30 条评测查询，每条对应一个主题簇（略带查询噪声）
    bench_queries: list[list[float]] = []
    for qi in range(BENCH_QUERIES):
        base = centers[qi % num_clusters]
        q = normalize([b + rng.gauss(0.0, 0.045) for b in base])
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


def extract_top_node_type(plan_node: dict) -> str:
    """提取实际扫描主表/索引的关键算子类型，便于验证执行计划确实走了预期索引。"""
    types: list[str] = []

    def walk(node: dict):
        nt = node.get("Node Type", "")
        idx = node.get("Index Name")
        if idx:
            types.append(f"{nt}({idx})")
        elif "Scan" in nt:
            types.append(nt)
        for child in node.get("Plans", []):
            walk(child)

    walk(plan_node)
    return " + ".join(types) if types else plan_node.get("Node Type", "Unknown")


def run_metadata_benchmark(
    records: list[tuple[int, str, str, int, str, list[float]]],
    query_vec: list[float],
    bench_queries: list[list[float]],
) -> dict:
    with tempfile.TemporaryDirectory(prefix="knowly-20-exp-") as tmp:
        tsv_path = Path(tmp) / "bench_docs.tsv"
        with tsv_path.open("w", encoding="utf-8") as f:
            for rid, grp, status, year, tags_json, vec in records:
                f.write(f"{rid}\t{grp}\t{status}\t{year}\t{tags_json}\t{vec_literal(vec)}\n")

        subprocess.run(
            ["docker", "--context", DOCKER_CONTEXT, "cp", str(tsv_path), f"{PG_CONTAINER}:/tmp/knowly20_bench.tsv"],
            check=True,
        )

        q_real_lit = vec_literal(query_vec)
        strict_where = FILTER_SCENARIOS[1]["where_sql"]

        sql_lines = [
            "\\set ON_ERROR_STOP on",
            "\\pset tuples_only on",
            "\\pset format unaligned",
            "SET max_parallel_maintenance_workers = 0;",
            "SET maintenance_work_mem = '256MB';",
            """CREATE TEMP TABLE bench_docs (
                id int PRIMARY KEY,
                source_group text NOT NULL,
                status text NOT NULL,
                doc_year int NOT NULL,
                tags jsonb NOT NULL,
                vec halfvec(1024) NOT NULL
            );""",
            "COPY bench_docs (id, source_group, status, doc_year, tags, vec) FROM '/tmp/knowly20_bench.tsv';",
            "ANALYZE bench_docs;",
            "SELECT '@@TABLE_STATS@@';",
            """SELECT jsonb_build_object(
                'total', count(*),
                'broad_20pct', count(*) FILTER (WHERE status = 'active'),
                'strict_0p6pct', count(*) FILTER (WHERE source_group = 'kb_offline' AND status = 'active'),
                'narrow_0p15pct', count(*) FILTER (WHERE source_group = 'kb_offline' AND status = 'active' AND tags @> '{"verified": true}'::jsonb),
                'table_size_bytes', pg_table_size('bench_docs')
            )::text FROM bench_docs;""",
        ]

        # ------------------------------------------------------------------
        # 阶段 1：精确扫描真值基线（无索引 Seq Scan），含三档过滤 + 真实问句
        # ------------------------------------------------------------------
        sql_lines.extend([
            "SET enable_indexscan = off;",
            "SET enable_bitmapscan = off;",
            "SET enable_seqscan = on;",
            "SELECT '@@REAL_EXACT_FILTERED@@';",
            f"SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'source_group', source_group, 'status', status, 'doc_year', doc_year, 'dist', round(dist::numeric, 6)) ORDER BY dist, id), '[]'::jsonb)::text FROM ("
            f"SELECT id, source_group, status, doc_year, vec <=> '{q_real_lit}'::halfvec(1024) AS dist "
            f"FROM bench_docs WHERE {strict_where} ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
        ])
        for sc in FILTER_SCENARIOS:
            key = sc["key"]
            w = sc["where_sql"]
            for qi, qv in enumerate(bench_queries):
                ql = vec_literal(qv)
                sql_lines.append(f"SELECT '@@EXACT_IDS_{key}_{qi}@@';")
                sql_lines.append(
                    f"SELECT COALESCE(jsonb_agg(id), '[]'::jsonb)::text FROM ("
                    f"SELECT id FROM bench_docs WHERE {w} ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K}) t;"
                )
                sql_lines.append(f"SELECT '@@EXACT_PLAN_{key}_{qi}@@';")
                sql_lines.append(
                    f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) "
                    f"SELECT id FROM bench_docs WHERE {w} ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K};"
                )

        # ------------------------------------------------------------------
        # 阶段 2：构建全局 HNSW 索引（默认甜点 m=16, ef_construction=64）
        # ------------------------------------------------------------------
        sql_lines.extend([
            "SELECT '@@GLOBAL_HNSW_BUILD_START@@';",
            "SELECT extract(epoch FROM clock_timestamp())::text;",
            "CREATE INDEX idx_global_hnsw ON bench_docs USING hnsw (vec halfvec_cosine_ops) WITH (m = 16, ef_construction = 64);",
            "SELECT '@@GLOBAL_HNSW_BUILD_END@@';",
            "SELECT extract(epoch FROM clock_timestamp())::text;",
            "SELECT '@@GLOBAL_HNSW_SIZE@@';",
            "SELECT pg_relation_size('idx_global_hnsw')::text;",
            "ANALYZE bench_docs;",
            "SET enable_indexscan = on;",
            "SET enable_bitmapscan = on;",
            "SET enable_seqscan = off;",
            f"SET hnsw.ef_search = {DEFAULT_EF_SEARCH};",
            "SET hnsw.iterative_scan = off;",
            # 2a) 无过滤纯向量搜索（真实问句）
            "SELECT '@@REAL_UNFILTERED_HNSW@@';",
            f"SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'source_group', source_group, 'status', status, 'doc_year', doc_year, 'dist', round(dist::numeric, 6)) ORDER BY dist, id), '[]'::jsonb)::text FROM ("
            f"SELECT id, source_group, status, doc_year, vec <=> '{q_real_lit}'::halfvec(1024) AS dist "
            f"FROM bench_docs ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
            # 2b) 真实问句在默认 HNSW + WHERE (iterative_scan = off) 下的表现
            "SELECT '@@REAL_POSTFILTER_OFF@@';",
            f"SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'source_group', source_group, 'status', status, 'doc_year', doc_year, 'dist', round(dist::numeric, 6)) ORDER BY dist, id), '[]'::jsonb)::text FROM ("
            f"SELECT id, source_group, status, doc_year, vec <=> '{q_real_lit}'::halfvec(1024) AS dist "
            f"FROM bench_docs WHERE {strict_where} ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
        ])

        # 2c) 三种 HNSW 扫描模式（off / relaxed_order / strict_order）在三档选择性下实测
        for mode in ("off", "relaxed_order", "strict_order"):
            sql_lines.append(f"SET hnsw.iterative_scan = {mode};")
            if mode == "strict_order":
                sql_lines.append("SELECT '@@REAL_ITER_STRICT@@';")
                sql_lines.append(
                    f"SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'source_group', source_group, 'status', status, 'doc_year', doc_year, 'dist', round(dist::numeric, 6)) ORDER BY dist, id), '[]'::jsonb)::text FROM ("
                    f"SELECT id, source_group, status, doc_year, vec <=> '{q_real_lit}'::halfvec(1024) AS dist "
                    f"FROM bench_docs WHERE {strict_where} ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;"
                )
            for sc in FILTER_SCENARIOS:
                key = sc["key"]
                w = sc["where_sql"]
                for qi, qv in enumerate(bench_queries):
                    ql = vec_literal(qv)
                    sql_lines.append(f"SELECT '@@HNSW_{mode}_{key}_IDS_{qi}@@';")
                    sql_lines.append(
                        f"SELECT COALESCE(jsonb_agg(id), '[]'::jsonb)::text FROM ("
                        f"SELECT id FROM bench_docs WHERE {w} ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K}) t;"
                    )
                    sql_lines.append(f"SELECT '@@HNSW_{mode}_{key}_PLAN_{qi}@@';")
                    sql_lines.append(
                        f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) "
                        f"SELECT id FROM bench_docs WHERE {w} ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K};"
                    )

        # ------------------------------------------------------------------
        # 阶段 3：Partial HNSW Index（针对高频切面 source_group='kb_offline' AND status='active'）
        # ------------------------------------------------------------------
        sql_lines.extend([
            "DROP INDEX idx_global_hnsw;",
            "SET hnsw.iterative_scan = off;",
            "SELECT '@@PARTIAL_HNSW_BUILD_START@@';",
            "SELECT extract(epoch FROM clock_timestamp())::text;",
            "CREATE INDEX idx_partial_offline_active ON bench_docs USING hnsw (vec halfvec_cosine_ops) "
            "WITH (m = 16, ef_construction = 64) WHERE source_group = 'kb_offline' AND status = 'active';",
            "SELECT '@@PARTIAL_HNSW_BUILD_END@@';",
            "SELECT extract(epoch FROM clock_timestamp())::text;",
            "SELECT '@@PARTIAL_HNSW_SIZE@@';",
            "SELECT pg_relation_size('idx_partial_offline_active')::text;",
            "ANALYZE bench_docs;",
            "SELECT '@@REAL_PARTIAL_HNSW@@';",
            f"SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'source_group', source_group, 'status', status, 'doc_year', doc_year, 'dist', round(dist::numeric, 6)) ORDER BY dist, id), '[]'::jsonb)::text FROM ("
            f"SELECT id, source_group, status, doc_year, vec <=> '{q_real_lit}'::halfvec(1024) AS dist "
            f"FROM bench_docs WHERE {strict_where} ORDER BY vec <=> '{q_real_lit}'::halfvec(1024) LIMIT {TOP_K}) t;",
        ])
        for qi, qv in enumerate(bench_queries):
            ql = vec_literal(qv)
            sql_lines.append(f"SELECT '@@PARTIAL_strict_0p6pct_IDS_{qi}@@';")
            sql_lines.append(
                f"SELECT COALESCE(jsonb_agg(id), '[]'::jsonb)::text FROM ("
                f"SELECT id FROM bench_docs WHERE {strict_where} ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K}) t;"
            )
            sql_lines.append(f"SELECT '@@PARTIAL_strict_0p6pct_PLAN_{qi}@@';")
            sql_lines.append(
                f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) "
                f"SELECT id FROM bench_docs WHERE {strict_where} ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K};"
            )

        # ------------------------------------------------------------------
        # 阶段 4：B-Tree（标量列）+ GIN（JSONB）前置过滤 + 精确排序回退
        # ------------------------------------------------------------------
        sql_lines.extend([
            "DROP INDEX idx_partial_offline_active;",
            "CREATE INDEX idx_meta_btree ON bench_docs (source_group, status);",
            "CREATE INDEX idx_meta_tags_gin ON bench_docs USING gin (tags jsonb_path_ops);",
            "SELECT '@@META_INDEX_SIZES@@';",
            "SELECT jsonb_build_object('btree_bytes', pg_relation_size('idx_meta_btree'), 'gin_bytes', pg_relation_size('idx_meta_tags_gin'))::text;",
            "ANALYZE bench_docs;",
            "SET enable_seqscan = off;",
            "SET enable_indexscan = on;",
            "SET enable_bitmapscan = on;",
        ])
        for sc in FILTER_SCENARIOS[1:]:  # strict_0p6pct 和 narrow_0p15pct
            key = sc["key"]
            w = sc["where_sql"]
            for qi, qv in enumerate(bench_queries):
                ql = vec_literal(qv)
                sql_lines.append(f"SELECT '@@PREFILTER_{key}_IDS_{qi}@@';")
                sql_lines.append(
                    f"SELECT COALESCE(jsonb_agg(id), '[]'::jsonb)::text FROM ("
                    f"SELECT id FROM bench_docs WHERE {w} ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K}) t;"
                )
                sql_lines.append(f"SELECT '@@PREFILTER_{key}_PLAN_{qi}@@';")
                sql_lines.append(
                    f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) "
                    f"SELECT id FROM bench_docs WHERE {w} ORDER BY vec <=> '{ql}'::halfvec(1024) LIMIT {TOP_K};"
                )

        script = "\n".join(sql_lines) + "\n"
        try:
            stdout, stderr = run_psql(script, readonly=False)
        finally:
            subprocess.run(
                ["docker", "--context", DOCKER_CONTEXT, "exec", PG_CONTAINER, "rm", "-f", "/tmp/knowly20_bench.tsv"],
                check=False,
            )

    sec = parse_sections(stdout)
    table_stats = json.loads(sec["TABLE_STATS"])

    def summarize_runs(prefix: str, key: str, exact_truth: list[list[int]]) -> dict:
        times: list[float] = []
        buffers: list[int] = []
        recalls: list[float] = []
        returned_counts: list[int] = []
        underfilled = 0
        zero_results = 0
        plan_sample = ""
        for qi in range(BENCH_QUERIES):
            got = json.loads(sec[f"{prefix}_{key}_IDS_{qi}"])
            plan = json.loads(sec[f"{prefix}_{key}_PLAN_{qi}"])[0]
            if qi == 0:
                plan_sample = extract_top_node_type(plan["Plan"])
            times.append(float(plan["Execution Time"]))
            buffers.append(sum_buffers(plan["Plan"]))
            returned_counts.append(len(got))
            if len(got) < TOP_K:
                underfilled += 1
            if len(got) == 0:
                zero_results += 1
            truth = exact_truth[qi]
            denom = min(TOP_K, len(truth)) if truth else 1
            hit = len(set(got) & set(truth))
            recalls.append(hit / denom)
        return {
            "avg_returned": round(statistics.mean(returned_counts), 2),
            "min_returned": min(returned_counts),
            "underfilled_queries": underfilled,
            "zero_result_queries": zero_results,
            "avg_recall_at_10": round(statistics.mean(recalls), 4),
            "min_recall_at_10": round(min(recalls), 4),
            "median_query_ms": round(statistics.median(times), 3),
            "p95_query_ms": round(sorted(times)[int(len(times) * 0.95) - 1], 3),
            "median_buffers_blocks": int(statistics.median(buffers)),
            "sample_plan_nodes": plan_sample,
        }

    # 解析精确扫描真值
    exact_truth_by_sc: dict[str, list[list[int]]] = {}
    exact_summary_by_sc: dict[str, dict] = {}
    for sc in FILTER_SCENARIOS:
        key = sc["key"]
        truth_list: list[list[int]] = []
        times: list[float] = []
        buffers: list[int] = []
        for qi in range(BENCH_QUERIES):
            ids = json.loads(sec[f"EXACT_IDS_{key}_{qi}"])
            plan = json.loads(sec[f"EXACT_PLAN_{key}_{qi}"])[0]
            truth_list.append(ids)
            times.append(float(plan["Execution Time"]))
            buffers.append(sum_buffers(plan["Plan"]))
        exact_truth_by_sc[key] = truth_list
        exact_summary_by_sc[key] = {
            "avg_returned": round(statistics.mean(len(x) for x in truth_list), 2),
            "median_query_ms": round(statistics.median(times), 3),
            "median_buffers_blocks": int(statistics.median(buffers)),
        }

    # 解析全局 HNSW 三种模式
    hnsw_modes: dict[str, dict[str, dict]] = {}
    for mode in ("off", "relaxed_order", "strict_order"):
        hnsw_modes[mode] = {}
        for sc in FILTER_SCENARIOS:
            key = sc["key"]
            hnsw_modes[mode][key] = summarize_runs(f"HNSW_{mode}", key, exact_truth_by_sc[key])

    # 解析 Partial HNSW
    partial_summary = summarize_runs("PARTIAL", "strict_0p6pct", exact_truth_by_sc["strict_0p6pct"])

    # 解析 B-Tree / JSONB GIN 前置过滤精确回退
    prefilter_summary = {
        sc["key"]: summarize_runs("PREFILTER", sc["key"], exact_truth_by_sc[sc["key"]])
        for sc in FILTER_SCENARIOS[1:]
    }

    global_build_sec = round(float(sec["GLOBAL_HNSW_BUILD_END"]) - float(sec["GLOBAL_HNSW_BUILD_START"]), 3)
    global_size_bytes = int(sec["GLOBAL_HNSW_SIZE"])
    partial_build_sec = round(float(sec["PARTIAL_HNSW_BUILD_END"]) - float(sec["PARTIAL_HNSW_BUILD_START"]), 3)
    partial_size_bytes = int(sec["PARTIAL_HNSW_SIZE"])
    meta_sizes = json.loads(sec["META_INDEX_SIZES"])

    return {
        "table_stats": {
            **table_stats,
            "table_size_mb": round(table_stats["table_size_bytes"] / (1024 * 1024), 2),
        },
        "index_footprint": {
            "global_hnsw_build_seconds": global_build_sec,
            "global_hnsw_size_bytes": global_size_bytes,
            "global_hnsw_size_mb": round(global_size_bytes / (1024 * 1024), 2),
            "partial_hnsw_build_seconds": partial_build_sec,
            "partial_hnsw_size_bytes": partial_size_bytes,
            "partial_hnsw_size_mb": round(partial_size_bytes / (1024 * 1024), 2),
            "btree_size_kb": round(meta_sizes["btree_bytes"] / 1024, 1),
            "gin_size_kb": round(meta_sizes["gin_bytes"] / 1024, 1),
        },
        "exact_seq_baseline": exact_summary_by_sc,
        "global_hnsw_modes": hnsw_modes,
        "partial_hnsw_strict_0p6pct": partial_summary,
        "prefilter_exact_fallback": prefilter_summary,
        "real_query_comparison": {
            "unfiltered_hnsw_top10": json.loads(sec["REAL_UNFILTERED_HNSW"]),
            "filtered_exact_top10": json.loads(sec["REAL_EXACT_FILTERED"]),
            "filtered_hnsw_off_top10": json.loads(sec["REAL_POSTFILTER_OFF"]),
            "filtered_hnsw_strict_iter_top10": json.loads(sec["REAL_ITER_STRICT"]),
            "filtered_partial_hnsw_top10": json.loads(sec["REAL_PARTIAL_HNSW"]),
        },
        "pg_stderr": [l.strip() for l in stderr.splitlines() if l.strip()],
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

    print(f"3. 构造 {TOTAL_VECTORS} 条带 Metadata 的 1024 维测试集（种子 {SEED}）...")
    records, bench_queries = build_metadata_dataset(real_rows, real_vecs, query_vec)

    print("4. 在会话级 TEMP TABLE 内运行 Metadata 过滤五策略实测...")
    bench = run_metadata_benchmark(records, query_vec, bench_queries)

    offline_row = next((r for r in real_rows if int(r["id"]) == 56), real_rows[0])
    source_files = sorted(SOURCE_DIR.glob("*.txt"))
    source_sha = {sf.name: hashlib.sha256(sf.read_bytes()).hexdigest()[:16] for sf in source_files}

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
        "filter_scenarios": FILTER_SCENARIOS,
        "benchmark": bench,
    }

    out_path = EXP_DIR / "实验回读.json"
    out_path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n实测完成，已写入：{out_path}")

    print("\n=== 核心实测汇总 ===")
    ts = bench["table_stats"]
    fp = bench["index_footprint"]
    print(
        f"数据规模: {ts['total']} 条 ({ts['table_size_mb']} MB) | "
        f"宽松 20%: {ts['broad_20pct']} | 严格 0.6%: {ts['strict_0p6pct']} | 极窄 0.15%: {ts['narrow_0p15pct']}"
    )
    print(
        f"索引开销: 全局 HNSW {fp['global_hnsw_size_mb']} MB ({fp['global_hnsw_build_seconds']}s) | "
        f"Partial HNSW {fp['partial_hnsw_size_mb']} MB ({fp['partial_hnsw_build_seconds']}s) | "
        f"B-Tree {fp['btree_size_kb']} KB | GIN {fp['gin_size_kb']} KB"
    )
    for sc in FILTER_SCENARIOS:
        k = sc["key"]
        ex = bench["exact_seq_baseline"][k]
        print(f"\n--- {sc['name']} ({sc['where_sql']}) ---")
        print(f"  精确全表扫描: 返回 {ex['avg_returned']}/10 | 耗时 {ex['median_query_ms']} ms | 读页 {ex['median_buffers_blocks']}")
        for mode in ("off", "relaxed_order", "strict_order"):
            m = bench["global_hnsw_modes"][mode][k]
            print(
                f"  HNSW iter={mode:13s}: 返回 {m['avg_returned']:4.2f}/10 (不足10条={m['underfilled_queries']:2d}/30, 0条={m['zero_result_queries']:2d}/30) | "
                f"Recall@10={m['avg_recall_at_10']*100:5.1f}% | 耗时 {m['median_query_ms']:6.3f} ms | 读页 {m['median_buffers_blocks']}"
            )
        if k == "strict_0p6pct":
            p = bench["partial_hnsw_strict_0p6pct"]
            print(
                f"  Partial HNSW (0.6%)  : 返回 {p['avg_returned']:4.2f}/10 | Recall@10={p['avg_recall_at_10']*100:5.1f}% | "
                f"耗时 {p['median_query_ms']:6.3f} ms | 读页 {p['median_buffers_blocks']} | {p['sample_plan_nodes']}"
            )
        if k in bench["prefilter_exact_fallback"]:
            pf = bench["prefilter_exact_fallback"][k]
            print(
                f"  B-Tree/GIN+精确排序  : 返回 {pf['avg_returned']:4.2f}/10 | Recall@10={pf['avg_recall_at_10']*100:5.1f}% | "
                f"耗时 {pf['median_query_ms']:6.3f} ms | 读页 {pf['median_buffers_blocks']} | {pf['sample_plan_nodes']}"
            )

    rq = bench["real_query_comparison"]
    print("\n=== 真实问句核对 ===")
    for label, rows in rq.items():
        ids = [r["id"] for r in rows]
        hit56 = 56 in ids
        active_offline = sum(1 for r in rows if r["source_group"] == "kb_offline" and r["status"] == "active")
        print(f"  {label:32s}: 返回 {len(rows):2d} 条 | 有效目标 {active_offline:2d} 条 | 命中56号={hit56} | Top3={ids[:3]}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
