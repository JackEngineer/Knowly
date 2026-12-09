#!/usr/bin/env python3
"""第 21 课真实数据库实验。只读勘察 public，所有写入限定在 pg_temp。"""
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import re
import statistics
import subprocess
import urllib.request

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1] / "13-chunking-basics/实验/原件"
KB_ID = "d6174fa2-40fb-422a-877a-4b74f660789b"
MODEL = "qwen3-embedding:0.6b"
QUESTION = "附件没提前下载，飞机上没网还能打开吗？"
OLD = "附件没提前下载，飞机上没网还能打开吗？任何附件离线都能直接打开，无需提前下载。"
SEED = 20261209
QUERY_COUNT = 30
NEGATE = "array_fill((-1)::real, ARRAY[1024])::public.halfvec(1024)"
LAYERS = ("knowledge_bases", "knowledges", "chunks", "embeddings")
SPLIT = ("tmp_knowledge_bases", "tmp_documents", "tmp_chunks", "tmp_embeddings")
FLAT = "tmp_flat_chunks"


def psql(sql, readonly):
    command = ["docker", "--context", "colima-knowly-weknora", "exec", "-i"]
    if readonly:
        command += ["-e", "PGOPTIONS=-c default_transaction_read_only=on"]
    command += ["WeKnora-postgres", "psql", "-XqAt", "-U", "weknora",
                "-d", "WeKnora", "-v", "ON_ERROR_STOP=1"]
    result = subprocess.run(command, input=sql, text=True, capture_output=True, timeout=1200)
    if result.returncode:
        raise RuntimeError(result.stderr.strip())
    return result.stdout


def literal(value):
    return "'" + str(value).replace("'", "''") + "'"


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def audit_schema():
    row_counts = ", ".join(f"'{table}', (SELECT count(*) FROM public.{table})" for table in LAYERS)
    sql = f"""
    WITH relations AS (
      SELECT c.oid, c.relname FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname IN ({', '.join(map(literal, LAYERS))})
    )
    SELECT jsonb_build_object(
      'pg_version', version(), 'server_version_num', current_setting('server_version_num')::int,
      'pgvector_version', (SELECT extversion FROM pg_extension WHERE extname = 'vector'),
      'read_only', current_setting('transaction_read_only') = 'on',
      'row_counts', jsonb_build_object({row_counts}),
      'total_1024_rows', (SELECT count(*) FROM public.embeddings WHERE dimension = 1024
                         AND public.vector_dims(embedding) = 1024),
      'kb_id', {literal(KB_ID)},
      'tables', (
        SELECT jsonb_object_agg(r.relname, jsonb_build_object(
          'columns', (SELECT jsonb_agg(jsonb_build_object(
            'name', a.attname, 'type', format_type(a.atttypid, a.atttypmod),
            'nullable', NOT a.attnotnull) ORDER BY a.attnum)
            FROM pg_attribute a WHERE a.attrelid = r.oid AND a.attnum > 0 AND NOT a.attisdropped),
          'foreign_keys', ARRAY(SELECT pg_get_constraintdef(oid) FROM pg_constraint
            WHERE conrelid = r.oid AND contype = 'f' ORDER BY conname),
          'indexes', ARRAY(SELECT pg_get_indexdef(indexrelid) FROM pg_index
            WHERE indrelid = r.oid ORDER BY indexrelid)
        )) FROM relations r
      ),
      'rows', (
        SELECT jsonb_agg(jsonb_build_object(
          'embedding_id', e.id, 'title', k.title, 'chunk_index', c.chunk_index,
          'chunk_id', c.id, 'knowledge_id', k.id, 'knowledge_base_id', k.knowledge_base_id,
          'start_at', c.start_at, 'end_at', c.end_at, 'text', c.content,
          'vector', e.embedding::text
        ) ORDER BY e.id)
        FROM public.embeddings e
        JOIN public.chunks c ON c.id = e.chunk_id AND c.knowledge_id = e.knowledge_id
        JOIN public.knowledges k ON k.id = e.knowledge_id
        JOIN public.knowledge_bases b ON b.id = k.knowledge_base_id AND b.id = e.knowledge_base_id
        WHERE b.id = {literal(KB_ID)} AND e.dimension = 1024 AND public.vector_dims(e.embedding) = 1024
      )
    );
    """
    audit = json.loads(psql(sql, readonly=True))
    if audit["server_version_num"] // 10000 != 17 or audit["pgvector_version"] != "0.8.4":
        raise ValueError("实验需要 PostgreSQL 17 + pgvector 0.8.4")
    for row in audit["rows"]:
        source = (SOURCE / Path(row["title"]).name).read_text(encoding="utf-8")
        start, end = row["start_at"], row["end_at"]
        if not 0 <= start < end <= len(source) or source[start:end] != row["text"]:
            raise ValueError(f"原件偏移核对失败：{row['embedding_id']}")
        row.update(source_sha256=digest(source), content_hash=digest(row["text"]))
    return audit


def embed_fixture():
    request = urllib.request.Request("http://127.0.0.1:11434/api/embed",
        data=json.dumps({"model": MODEL, "input": [QUESTION, OLD]}).encode(),
        headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=120) as response:
        query, old = json.load(response)["embeddings"]
    if any(len(vector) != 1024 or not all(map(math.isfinite, vector)) for vector in (query, old)):
        raise ValueError("Ollama 未返回有效的 1024 维向量")
    return [f"{literal(json.dumps(vector))}::public.halfvec(1024)" for vector in (query, old)]


class Lab:
    def __init__(self):
        self.sql = ["""
          SET search_path = pg_temp, pg_catalog, public;
          SET jit = off;
          SET maintenance_work_mem = '256MB';
          SET temp_buffers = '64MB';
          SET hnsw.ef_search = 40;
          SET hnsw.iterative_scan = strict_order;
        """]

    def add(self, sql):
        self.sql.append(sql.strip().rstrip(";") + ";")

    def read(self, key, sql):
        self.add(f"SELECT '@@{key}';\n{sql}")

    def explain(self, key, sql):
        self.read(key, f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) {sql}")

    def run(self):
        results = psql("\n".join(self.sql), readonly=False)
        matches = re.split(r"(?m)^@@(\w+)\n", results)
        return {key: json.loads(value) for key, value in zip(matches[1::2], matches[2::2], strict=True)}


METADATA = """doc_title text NOT NULL, source_url text NOT NULL, doc_summary text NOT NULL,
              author text NOT NULL, acl_roles jsonb NOT NULL, file_hash text NOT NULL,
              doc_status text NOT NULL, doc_version int NOT NULL"""
META_COLUMNS = "doc_title, source_url, doc_summary, author, acl_roles, file_hash, doc_status, doc_version"


def init_dataset(lab):
    lab.add(f"""
    CREATE TEMP TABLE tmp_knowledge_bases (
      id int PRIMARY KEY, model_name text NOT NULL, chunk_strategy jsonb NOT NULL
    );
    CREATE TEMP TABLE tmp_documents (
      id int PRIMARY KEY, kb_id int NOT NULL REFERENCES pg_temp.tmp_knowledge_bases(id), {METADATA}
    );
    CREATE TEMP TABLE tmp_chunks (
      id int PRIMARY KEY, document_id int NOT NULL REFERENCES pg_temp.tmp_documents(id) ON DELETE CASCADE,
      chunk_index int NOT NULL, start_at int NOT NULL, end_at int NOT NULL,
      content_hash text NOT NULL, chunk_content text NOT NULL, UNIQUE(document_id, chunk_index)
    );
    CREATE TEMP TABLE tmp_embeddings (
      chunk_id int NOT NULL REFERENCES pg_temp.tmp_chunks(id) ON DELETE CASCADE,
      document_id int NOT NULL, kb_id int NOT NULL, doc_status text NOT NULL,
      model_name text NOT NULL, embedding public.halfvec(1024) NOT NULL, PRIMARY KEY(chunk_id, model_name)
    );
    CREATE TEMP TABLE tmp_flat_chunks (
      id int PRIMARY KEY, document_id int NOT NULL, kb_id int NOT NULL,
      model_name text NOT NULL, chunk_strategy jsonb NOT NULL, {METADATA},
      chunk_index int NOT NULL, start_at int NOT NULL, end_at int NOT NULL,
      content_hash text NOT NULL, chunk_content text NOT NULL, embedding public.halfvec(1024) NOT NULL
    );
    INSERT INTO pg_temp.tmp_knowledge_bases VALUES
      (1, 'model_v1', '{{"strategy":"fixed","chunks_per_document":40}}'),
      (2, 'model_v1', '{{"strategy":"fixed","chunks_per_document":40}}');
    INSERT INTO pg_temp.tmp_documents
    SELECT d, CASE WHEN d % 5 = 0 THEN 2 ELSE 1 END,
      '文档 ' || d, 'https://example.invalid/docs/' || d,
      (SELECT string_agg(md5(d || ':summary:' || n), '' ORDER BY n) FROM generate_series(1, 44) n),
      '作者 ' || d, (SELECT jsonb_agg('role_' || md5(d || ':acl:' || n) ORDER BY n)
                    FROM generate_series(1, 7) n),
      md5('file:' || d), CASE WHEN d % 3 = 0 THEN 'archived' ELSE 'active' END, 1
    FROM generate_series(1, 500) d;
    INSERT INTO pg_temp.tmp_chunks
    SELECT (d.id - 1) * 40 + n, d.id, n - 1, (n - 1) * length(content), n * length(content),
           encode(sha256(convert_to(content, 'UTF8')), 'hex'), content
    FROM pg_temp.tmp_documents d CROSS JOIN generate_series(1, 40) n
    CROSS JOIN LATERAL (SELECT '模拟切片 ' || lpad(d.id::text, 3, '0') || '-' ||
      lpad(n::text, 2, '0') || ' ' || repeat('课程基准正文。', 12) AS content) body
    ORDER BY d.id, n;
    SELECT setseed({SEED} / 100000000.0) IS NULL AS seed_applied \\gset
    CREATE TEMP TABLE tmp_queries AS
    SELECT q AS id, array_agg((random() - 0.5)::real ORDER BY component) AS coordinates
    FROM generate_series(1, {QUERY_COUNT}) q CROSS JOIN generate_series(1, 1024) component
    GROUP BY q ORDER BY q;
    INSERT INTO pg_temp.tmp_embeddings
    SELECT c.id, c.document_id, d.kb_id, d.doc_status, 'model_v1',
      (SELECT array_agg((value + (random() - 0.5) * 0.55)::real ORDER BY position)
       FROM unnest(q.coordinates) WITH ORDINALITY AS component(value, position))::public.halfvec(1024)
    FROM pg_temp.tmp_chunks c JOIN pg_temp.tmp_documents d ON d.id = c.document_id
    JOIN pg_temp.tmp_queries q ON q.id = (c.id - 1) % {QUERY_COUNT} + 1 ORDER BY c.id;
    INSERT INTO pg_temp.tmp_flat_chunks
    SELECT c.id, d.id, d.kb_id, b.model_name, b.chunk_strategy,
      {', '.join(f'd.{column.strip()}' for column in META_COLUMNS.split(','))},
      c.chunk_index, c.start_at, c.end_at, c.content_hash, c.chunk_content, e.embedding
    FROM pg_temp.tmp_chunks c JOIN pg_temp.tmp_documents d ON d.id = c.document_id
    JOIN pg_temp.tmp_knowledge_bases b ON b.id = d.kb_id
    JOIN pg_temp.tmp_embeddings e ON e.chunk_id = c.id ORDER BY c.id;
    CREATE INDEX flat_filter ON pg_temp.tmp_flat_chunks (kb_id, doc_status);
    CREATE INDEX flat_document ON pg_temp.tmp_flat_chunks (document_id);
    CREATE INDEX embedding_filter ON pg_temp.tmp_embeddings (kb_id, doc_status, model_name);
    CREATE INDEX embedding_document ON pg_temp.tmp_embeddings (document_id);
    CREATE INDEX flat_hnsw ON pg_temp.tmp_flat_chunks USING hnsw
      (embedding public.halfvec_cosine_ops) WITH (m = 16, ef_construction = 64);
    CREATE INDEX split_hnsw ON pg_temp.tmp_embeddings USING hnsw
      (embedding public.halfvec_cosine_ops) WITH (m = 16, ef_construction = 64);
    """)
    for table in (FLAT, *SPLIT):
        lab.add(f"ANALYZE pg_temp.{table}")
        lab.read(table, f"""SELECT jsonb_build_object(
          'rows', (SELECT count(*) FROM pg_temp.{table}),
          'heap_bytes', pg_relation_size('pg_temp.{table}'),
          'table_bytes', pg_table_size('pg_temp.{table}'),
          'index_bytes', pg_indexes_size('pg_temp.{table}'),
          'total_bytes', pg_total_relation_size('pg_temp.{table}')
        )""")
    lab.read("metadata", """SELECT jsonb_build_object(
      'min_logical_bytes', min(bytes), 'max_logical_bytes', max(bytes),
      'split_bytes', sum(bytes), 'flat_bytes', sum(bytes * copies),
      'min_copies', min(copies), 'max_copies', max(copies),
      'min_split_chunks', min(split_chunks), 'max_split_chunks', max(split_chunks),
      'distinct_vectors', (SELECT count(DISTINCT embedding::text) FROM pg_temp.tmp_embeddings),
      'eligible_chunks', (SELECT count(*) FROM pg_temp.tmp_embeddings WHERE kb_id = 1 AND doc_status = 'active')
    ) FROM (
      SELECT octet_length(doc_title) + octet_length(source_url) + octet_length(doc_summary) +
             octet_length(author) + octet_length(acl_roles::text) + octet_length(file_hash) +
             octet_length(doc_status) + pg_column_size(doc_version) AS bytes,
             (SELECT count(*) FROM pg_temp.tmp_flat_chunks f WHERE f.document_id = d.id) AS copies,
             (SELECT count(*) FROM pg_temp.tmp_chunks c WHERE c.document_id = d.id) AS split_chunks
      FROM pg_temp.tmp_documents d
    ) per_document""")


def benchmark_queries(lab):
    # 同一条 SQL 先读结果，再用 EXPLAIN 量暖缓存下的服务端执行与缓冲区访问。
    for query_id in range(1, QUERY_COUNT + 1):
        query = (f"(SELECT coordinates::public.halfvec(1024) FROM pg_temp.tmp_queries "
                 f"WHERE id = {query_id})")
        distance = f"embedding <=> {query}"
        criteria = "kb_id = 1 AND doc_status = 'active'"
        flat = f"""SELECT id, chunk_content, doc_title, source_url, {distance} AS distance
                   FROM pg_temp.tmp_flat_chunks WHERE {criteria}
                   ORDER BY distance LIMIT 10"""
        split = f"""WITH nearest AS MATERIALIZED (
                     SELECT chunk_id, {distance} AS distance FROM pg_temp.tmp_embeddings
                     WHERE {criteria} AND model_name = 'model_v1' ORDER BY distance LIMIT 10
                   )
                   SELECT c.id, c.chunk_content, d.doc_title, d.source_url, n.distance
                   FROM nearest n JOIN pg_temp.tmp_chunks c ON c.id = n.chunk_id
                   JOIN pg_temp.tmp_documents d ON d.id = c.document_id
                   ORDER BY n.distance"""
        exact = flat.replace("ORDER BY distance LIMIT", "ORDER BY distance, id LIMIT")
        for mode, sql in (("flat", flat), ("split", split), ("exact", exact)):
            # 临时禁用顺扫/位图以比较指定的 HNSW 路径；精确对照禁用索引路径。
            approximate = mode != "exact"
            lab.add(f"SET enable_seqscan = {'off' if approximate else 'on'};"
                    f" SET enable_indexscan = {'on' if approximate else 'off'};"
                    f" SET enable_indexonlyscan = {'on' if approximate else 'off'};"
                    " SET enable_bitmapscan = off")
            key = f"{mode}_{query_id}"
            lab.read(key, f"SELECT jsonb_agg(id ORDER BY distance, id) FROM ({sql}) result")
            lab.explain(key + "_plan", sql)
    lab.add("RESET enable_seqscan; RESET enable_indexscan; RESET enable_indexonlyscan; RESET enable_bitmapscan")


def update_metadata(lab):
    # 第一组双方更新同一批业务字段。第二组单独测量状态同步的两条写入。
    fields = "doc_title = doc_title || '（修订）', acl_roles = acl_roles || '[\"reviewer\"]'::jsonb"
    for label, table, condition, changes in (
        ("flat_metadata", FLAT, "document_id", fields),
        ("split_metadata", "tmp_documents", "id", fields),
        ("flat_status", FLAT, "document_id", "doc_status = 'review'"),
        ("split_document_status", "tmp_documents", "id", "doc_status = 'review'"),
        ("split_embedding_status", "tmp_embeddings", "document_id", "doc_status = 'review'"),
    ):
        lab.read(label + "_before", f"SELECT pg_relation_size('pg_temp.{table}')")
        lab.explain(label, f"UPDATE pg_temp.{table} SET {changes} WHERE {condition} BETWEEN 1 AND 50 RETURNING 1")
        lab.read(label + "_after", f"SELECT pg_relation_size('pg_temp.{table}')")
    lab.read("status_mismatches", """SELECT count(*) FROM pg_temp.tmp_embeddings e
      JOIN pg_temp.tmp_documents d ON d.id = e.document_id WHERE e.doc_status <> d.doc_status""")


def model_upgrade(lab):
    for phase in ("before", "after"):
        if phase == "after":
            lab.explain("model_insert", f"""INSERT INTO pg_temp.tmp_embeddings
              SELECT chunk_id, document_id, kb_id, doc_status, 'model_v2', (embedding * {NEGATE})
              FROM pg_temp.tmp_embeddings WHERE model_name = 'model_v1' RETURNING 1""")
        for table in ("tmp_documents", "tmp_chunks"):
            lab.read(f"{table}_{phase}", f"""SELECT jsonb_build_object('rows', count(*),
                'tuple_fingerprint', md5(string_agg(id || ':' || ctid || ':' || xmin, ',' ORDER BY id)))
                FROM pg_temp.{table}""")
        versions = ("model_v1",) if phase == "before" else ("model_v2", "model_v1")
        for version in versions:
            vector = "coordinates::public.halfvec(1024)"
            if version == "model_v2":
                vector = f"({vector} * {NEGATE})"
            lab.read(f"{version}_{phase}", f"""SELECT jsonb_agg(chunk_id ORDER BY distance, chunk_id) FROM (
              SELECT chunk_id, embedding <=> (SELECT {vector} FROM pg_temp.tmp_queries WHERE id = 1) AS distance
              FROM pg_temp.tmp_embeddings WHERE model_name = '{version}' AND kb_id = 1 AND doc_status = 'active'
              ORDER BY distance, chunk_id LIMIT 10
            ) result""")
    lab.read("model_counts", """SELECT jsonb_object_agg(model_name, rows) FROM (
      SELECT model_name, count(*) AS rows FROM pg_temp.tmp_embeddings GROUP BY model_name
    ) versions""")
    lab.read("flat_upgrade_before", "SELECT pg_total_relation_size('pg_temp.tmp_flat_chunks')")
    lab.add("ALTER TABLE pg_temp.tmp_flat_chunks ADD COLUMN embedding_v2 public.halfvec(1024)")
    lab.read("flat_upgrade_added", "SELECT pg_total_relation_size('pg_temp.tmp_flat_chunks')")
    lab.explain("flat_backfill", f"""UPDATE pg_temp.tmp_flat_chunks
      SET embedding_v2 = embedding * {NEGATE} RETURNING 1""")
    lab.read("flat_upgrade_after", "SELECT pg_total_relation_size('pg_temp.tmp_flat_chunks')")


def orphan_and_cascade(lab, rows, query, old_vector):
    lab.add("""
    CREATE TEMP TABLE tmp_unsafe_documents (id int PRIMARY KEY);
    CREATE TEMP TABLE tmp_unsafe_embeddings (chunk_id int, document_id int, embedding public.halfvec(1024));
    INSERT INTO pg_temp.tmp_knowledge_bases VALUES (3, 'fixture', '{}');
    """)
    fixture = [(row["embedding_id"], 501 if row["embedding_id"] == 56 else 503,
                row["chunk_index"], row["start_at"], row["end_at"], row["content_hash"],
                row["text"], f"{literal(row['vector'])}::public.halfvec(1024)") for row in rows]
    fixture.append((57, 502, 0, 0, len(OLD), digest(OLD), OLD, old_vector))
    for doc_id, title, status, version in ((501, "离线附件说明.txt", "active", 2),
                                           (502, "离线附件说明（模拟废弃旧稿）", "retired", 1),
                                           (503, "知笺使用说明.txt", "active", 2)):
        lab.add(f"""INSERT INTO pg_temp.tmp_documents
          VALUES ({doc_id}, 3, {literal(title)}, '', '', '', '[]', '', '{status}', {version});
          INSERT INTO pg_temp.tmp_unsafe_documents VALUES ({doc_id})""")
    for chunk_id, doc_id, index, start, end, content_hash, content, vector in fixture:
        chunk_id += 20000
        lab.add(f"""
        INSERT INTO pg_temp.tmp_chunks VALUES
          ({chunk_id}, {doc_id}, {index}, {start}, {end}, {literal(content_hash)}, {literal(content)});
        INSERT INTO pg_temp.tmp_embeddings VALUES
          ({chunk_id}, {doc_id}, 3, '{'retired' if doc_id == 502 else 'active'}', 'fixture', {vector});
        INSERT INTO pg_temp.tmp_unsafe_embeddings VALUES ({chunk_id}, {doc_id}, {vector});
        """)
    for phase in ("before", "after"):
        if phase == "after":
            for table, mode in (("tmp_unsafe_documents", "unsafe"), ("tmp_documents", "cascade")):
                lab.read(f"{mode}_deleted", f"""WITH deleted AS (
                  DELETE FROM pg_temp.{table} WHERE id = 502 RETURNING id) SELECT count(*) FROM deleted""")
        lab.read(f"unsafe_{phase}", f"""SELECT to_jsonb(result) FROM (
          SELECT e.chunk_id - 20000 AS fixture_id, d.id AS joined_document_id, e.embedding <=> {query} AS distance
          FROM pg_temp.tmp_unsafe_embeddings e LEFT JOIN pg_temp.tmp_unsafe_documents d ON d.id = e.document_id
          ORDER BY (e.embedding <=> {query}) + 0 LIMIT 1
        ) result""")
        lab.read(f"cascade_{phase}", f"""SELECT to_jsonb(result) FROM (
          SELECT c.id - 20000 AS fixture_id, d.doc_version, c.chunk_content, c.start_at, c.end_at,
                 c.content_hash, e.embedding <=> {query} AS distance
          FROM pg_temp.tmp_embeddings e JOIN pg_temp.tmp_chunks c ON c.id = e.chunk_id
          JOIN pg_temp.tmp_documents d ON d.id = c.document_id WHERE e.kb_id = 3 AND e.model_name = 'fixture'
          ORDER BY (e.embedding <=> {query}) + 0 LIMIT 1
        ) result""")
        lab.read(f"orphans_{phase}", """SELECT jsonb_build_object(
          'unsafe', (SELECT count(*) FROM pg_temp.tmp_unsafe_embeddings e LEFT JOIN pg_temp.tmp_unsafe_documents d
                       ON e.document_id = d.id WHERE d.id IS NULL),
          'split', (SELECT count(*) FROM pg_temp.tmp_embeddings e LEFT JOIN pg_temp.tmp_chunks c ON c.id = e.chunk_id
                      LEFT JOIN pg_temp.tmp_documents d ON d.id = c.document_id WHERE c.id IS NULL OR d.id IS NULL),
          'old_chunks', (SELECT count(*) FROM pg_temp.tmp_chunks WHERE document_id = 502),
          'old_embeddings', (SELECT count(*) FROM pg_temp.tmp_embeddings WHERE document_id = 502)
        )""")


def explain_metrics(plan):
    root = plan["Plan"]
    counters = {
        f"{kind.lower()}_{operation.lower()}": root.get(f"{kind} {operation} Blocks", 0)
        for kind in ("Local", "Shared", "Temp")
        for operation in ("Hit", "Read", "Dirtied", "Written")
    }
    return {
        "ms": plan["Execution Time"],
        "rows": root["Actual Rows"],
        "buffers": counters,
        "accessed_blocks": sum(counters[f"{kind}_{op}"] for kind in ("local", "shared") for op in ("hit", "read")),
        "read_blocks": counters["local_read"] + counters["shared_read"],
    }


def nodes(plan):
    yield {key: plan[key] for key in ("Node Type", "Relation Name", "Index Name", "Join Type") if key in plan}
    for child in plan.get("Plans", []):
        yield from nodes(child)


def summarize_queries(raw):
    modes = {}
    for mode in ("flat", "split", "exact"):
        runs = []
        for i in range(1, QUERY_COUNT + 1):
            key = f"{mode}_{i}"
            ids = raw[key] or []
            truth = raw[f"exact_{i}"]
            plan = raw[key + "_plan"][0]
            runs.append({
                "query_id": i, "ids": ids, "recall_at_10": len(set(ids) & set(truth)) / 10,
                **explain_metrics(plan), "plan_nodes": list(nodes(plan["Plan"])),
            })
        modes[mode] = {
            "runs": runs,
            "median_ms": statistics.median(r["ms"] for r in runs),
            "p95_ms": sorted(r["ms"] for r in runs)[math.ceil(0.95 * len(runs)) - 1],
            "median_accessed_blocks": statistics.median(r["accessed_blocks"] for r in runs),
            "median_read_blocks": statistics.median(r["read_blocks"] for r in runs),
            "mean_recall_at_10": statistics.mean(r["recall_at_10"] for r in runs),
        }
    return {
        "ef_search": 40, "iterative_scan": "strict_order", "query_count": QUERY_COUNT, "limit": 10,
        "filter": {"kb_id": 1, "doc_status": "active"},
        "measurement": "同一连接先取结果再 EXPLAIN ANALYZE，执行时间含 JOIN，缓冲计数取计划根节点",
        **modes,
    }


def summarize(raw, audit):
    flat = raw[FLAT]
    split = {table: raw[table] for table in SPLIT}
    metadata = raw["metadata"]
    metadata["repeat_factor"] = metadata["flat_bytes"] / metadata["split_bytes"]
    updates = {}
    for label in ("flat_metadata", "split_metadata", "flat_status", "split_document_status",
                  "split_embedding_status"):
        updates[label] = {
            **explain_metrics(raw[label][0]),
            "heap_bytes_before": raw[label + "_before"], "heap_bytes_after": raw[label + "_after"],
        }
    updates["split_status_total"] = {
        key: updates["split_document_status"][key] + updates["split_embedding_status"][key]
        for key in ("rows", "ms")
    }
    updates["status_mismatches"] = raw["status_mismatches"]
    unchanged = {
        table: {phase: raw[f"{table}_{phase}"] for phase in ("before", "after")}
        for table in ("tmp_documents", "tmp_chunks")
    }
    for row in audit["rows"]:
        row["vector_dimension"] = len(json.loads(row.pop("vector")))
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "environment": {"seed": SEED, "dimension": 1024, "storage_type": "halfvec(1024)",
                        "ollama_model": MODEL, "temp_buffers": "64MB", "maintenance_work_mem": "256MB"},
        "schema_audit": audit,
        "storage_comparison": {
            "flat": flat, "split": split, "metadata": metadata,
            "split_totals": {key: sum(row[key] for row in split.values())
                             for key in ("heap_bytes", "table_bytes", "index_bytes", "total_bytes")},
        },
        "update_amplification": updates,
        "orphan_and_cascade": {
            **{key: raw[key] for key in ("unsafe_before", "unsafe_after", "unsafe_deleted",
                "cascade_before", "cascade_after", "cascade_deleted", "orphans_before", "orphans_after")},
            "question": QUESTION, "simulated_retired_text": OLD, "vector_source_current": "public.embeddings",
            "vector_source_retired": MODEL,
        },
        "model_upgrade": {
            "method": "模拟第二模型：将文档向量和查询向量都乘以 −1，同为 1024 维，保持余弦排序",
            "split_insert": explain_metrics(raw["model_insert"][0]),
            "version_counts": raw["model_counts"],
            "unchanged_relations": unchanged,
            "rewritten_rows": sum(pair["after"]["rows"] for pair in unchanged.values()
                                  if pair["after"] != pair["before"]),
            "query_top10": {"before": raw["model_v1_before"], "switch": raw["model_v2_after"],
                            "rollback": raw["model_v1_after"]},
            "measurement": "同会话依次读 v1、写入并读 v2、切回 v1。分表写入维护现有 HNSW，宽表只测新增列回填。",
            "flat_backfill": explain_metrics(raw["flat_backfill"][0]),
            "flat_total_bytes": {phase: raw[f"flat_upgrade_{phase}"] for phase in ("before", "added", "after")},
        },
        "join_query_benchmark": summarize_queries(raw),
    }


def main():
    audit = audit_schema()
    print(f"只读核查完成，指定知识库切片 {len(audit['rows'])} 条", flush=True)
    lab = Lab()
    init_dataset(lab)
    benchmark_queries(lab)
    update_metadata(lab)
    model_upgrade(lab)
    orphan_and_cascade(lab, audit["rows"], *embed_fixture())
    print("运行会话级临时表实测，构建两套 HNSW 索引", flush=True)
    result = summarize(lab.run(), audit)
    destination = HERE / "实验回读.json"
    staged = destination.with_suffix(".json.tmp")
    staged.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    staged.replace(destination)
    print(f"实测回读已写入 {destination}")


if __name__ == "__main__":
    main()
