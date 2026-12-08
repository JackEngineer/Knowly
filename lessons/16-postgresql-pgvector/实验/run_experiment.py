#!/usr/bin/env python3
"""执行第 16 课 PostgreSQL + pgvector 存储结构与维度约束实测，并将真实输出写入 实验回读.json。"""
from __future__ import annotations

from datetime import datetime, timezone, timedelta
import json
from pathlib import Path
import subprocess
import urllib.request

ROOT = Path(__file__).resolve().parents[3]
EXP_DIR = Path(__file__).resolve().parent
SQL_PATH = EXP_DIR / "核对存储结构.sql"
OUT_PATH = EXP_DIR / "实验回读.json"

DOCKER_CONTEXT = "colima-knowly-weknora"
PG_CONTAINER = "WeKnora-postgres"
KB_ID = "d6174fa2-40fb-422a-877a-4b74f660789b"
OLLAMA_URL = "http://127.0.0.1:11434/api/embed"
EMBED_MODEL = "qwen3-embedding:0.6b"
QUERY_TEXT = "附件没提前下载，飞机上没网还能打开吗？"


def run_psql(sql: str, extra_args: list[str] | None = None, check: bool = True) -> subprocess.CompletedProcess[str]:
    """在 WeKnora-postgres 容器中执行 psql 命令。"""
    cmd = [
        "docker", "--context", DOCKER_CONTEXT,
        "exec", "-i", PG_CONTAINER,
        "psql", "-X", "-qAt", "-U", "weknora", "-d", "WeKnora",
    ]
    if extra_args:
        cmd.extend(extra_args)
    return subprocess.run(cmd, input=sql, text=True, capture_output=True, check=check)


def ollama_embed(texts: list[str]) -> list[list[float]]:
    """调用本机 Ollama 计算 float32 向量。"""
    req = urllib.request.Request(
        OLLAMA_URL,
        data=json.dumps({"model": EMBED_MODEL, "input": texts}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return data["embeddings"]


def vec_literal(vec: list[float]) -> str:
    return "[" + ",".join(f"{x:.10g}" for x in vec) + "]"


def main() -> None:
    # 1. 只读读取真实表结构、索引与第 15 课 6 条向量记录
    schema_res = run_psql(
        SQL_PATH.read_text(encoding="utf-8"),
        extra_args=["-v", "ON_ERROR_STOP=1", "-v", f"kb_id={KB_ID}"],
    )
    schema_data = json.loads(schema_res.stdout.strip())
    rows = schema_data["rows"]
    assert len(rows) == 6, f"预期第 15 课知识库有 6 行向量，实际为 {len(rows)}"

    # 2. 用本机 Ollama 实时计算原问句和 6 条 indexed_text 的原始 float32 向量，做真正的 float32 vs halfvec 精度对比
    all_texts = [QUERY_TEXT] + [r["indexed_text"] for r in rows]
    all_vecs = ollama_embed(all_texts)
    query_vec = all_vecs[0]
    row_f32_vecs = all_vecs[1:]

    # 3. 临时表实测：固定维度 vector(1024) 写入 1536 维报错
    fixed_insert_sql = """
    CREATE TEMP TABLE lab_fixed (
      id int PRIMARY KEY,
      embedding vector(1024)
    );
    INSERT INTO lab_fixed
    SELECT id, embedding::vector FROM embeddings WHERE id = 56;
    INSERT INTO lab_fixed VALUES (
      999,
      ('[' || array_to_string(array_fill(0.01::real, ARRAY[1536]), ',') || ']')::vector
    );
    """
    fixed_res = run_psql(fixed_insert_sql, extra_args=["-v", "ON_ERROR_STOP=1"], check=False)
    assert fixed_res.returncode != 0, "固定维度插入 1536 维预期报错但未报错"
    fixed_error = fixed_res.stderr.strip().splitlines()[0]

    # 4. 临时表实测：不定维度 halfvec + dimension 列混存 1024 与 1536 维，不加 WHERE 查询报错，加 WHERE 查询成功并连表回查原文
    q_lit = vec_literal(query_vec)
    flex_unfiltered_sql = f"""
    CREATE TEMP TABLE lab_flex (
      id int PRIMARY KEY,
      chunk_id varchar(64),
      dimension int NOT NULL,
      embedding halfvec
    );
    INSERT INTO lab_flex
    SELECT id, chunk_id, dimension, embedding
    FROM embeddings
    WHERE knowledge_base_id = '{KB_ID}';
    INSERT INTO lab_flex VALUES (
      999,
      'demo-1536-chunk',
      1536,
      ('[' || array_to_string(array_fill(0.01::real, ARRAY[1536]), ',') || ']')::halfvec
    );
    SELECT id, embedding <=> '{q_lit}'::halfvec AS dist
    FROM lab_flex
    ORDER BY dist
    LIMIT 3;
    """
    flex_unfiltered_res = run_psql(flex_unfiltered_sql, extra_args=["-v", "ON_ERROR_STOP=1"], check=False)
    assert flex_unfiltered_res.returncode != 0, "混存维度不加 WHERE 查询预期报错但未报错"
    flex_unfiltered_error = flex_unfiltered_res.stderr.strip().splitlines()[0]

    # 5. 临时表实测：加上 WHERE dimension = 1024 连表 chunks/knowledges 查回原文，并与原始 float32 向量算分对照
    f32_values_sql = ",\n".join(
        f"({r['id']}, '{vec_literal(v)}'::vector(1024))"
        for r, v in zip(rows, row_f32_vecs)
    )
    filtered_and_precision_sql = f"""
    CREATE TEMP TABLE lab_flex (
      id int PRIMARY KEY,
      chunk_id varchar(64),
      knowledge_id varchar(64),
      dimension int NOT NULL,
      embedding halfvec
    );
    INSERT INTO lab_flex
    SELECT id, chunk_id, knowledge_id, dimension, embedding
    FROM embeddings
    WHERE knowledge_base_id = '{KB_ID}';
    INSERT INTO lab_flex VALUES (
      999,
      'demo-1536-chunk',
      'demo-1536-doc',
      1536,
      ('[' || array_to_string(array_fill(0.01::real, ARRAY[1536]), ',') || ']')::halfvec
    );
    CREATE TEMP TABLE lab_f32 (
      id int PRIMARY KEY,
      vec_f32 vector(1024)
    );
    INSERT INTO lab_f32 VALUES
    {f32_values_sql};

    SELECT jsonb_build_object(
      'dimension_counts', (
        SELECT jsonb_agg(jsonb_build_object('dimension', dimension, 'count', cnt) ORDER BY dimension)
        FROM (SELECT dimension, count(*) AS cnt FROM lab_flex GROUP BY dimension) t
      ),
      'filtered_top3', (
        SELECT jsonb_agg(row_to_json(t))
        FROM (
          SELECT
            lf.id,
            k.title AS knowledge_title,
            c.chunk_index,
            c.start_at,
            c.end_at,
            round((1 - (lf.embedding <=> '{q_lit}'::halfvec))::numeric, 6) AS halfvec_score,
            round((1 - (f.vec_f32 <=> '{q_lit}'::vector(1024)))::numeric, 6) AS float32_score,
            round(abs((1 - (lf.embedding <=> '{q_lit}'::halfvec)) - (1 - (f.vec_f32 <=> '{q_lit}'::vector(1024))))::numeric, 6) AS abs_diff,
            c.content
          FROM lab_flex lf
          JOIN lab_f32 f ON f.id = lf.id
          JOIN chunks c ON c.id = lf.chunk_id
          JOIN knowledges k ON k.id = lf.knowledge_id
          WHERE lf.dimension = 1024
          ORDER BY lf.embedding <=> '{q_lit}'::halfvec
          LIMIT 3
        ) t
      ),
      'all6_precision_compare', (
        SELECT jsonb_agg(row_to_json(t))
        FROM (
          SELECT
            lf.id,
            k.title AS knowledge_title,
            c.chunk_index,
            round((1 - (lf.embedding <=> '{q_lit}'::halfvec))::numeric, 6) AS halfvec_score,
            round((1 - (f.vec_f32 <=> '{q_lit}'::vector(1024)))::numeric, 6) AS float32_score,
            round(abs((1 - (lf.embedding <=> '{q_lit}'::halfvec)) - (1 - (f.vec_f32 <=> '{q_lit}'::vector(1024))))::numeric, 6) AS abs_diff,
            pg_column_size(f.vec_f32) AS f32_bytes,
            pg_column_size(lf.embedding) AS halfvec_bytes
          FROM lab_flex lf
          JOIN lab_f32 f ON f.id = lf.id
          JOIN chunks c ON c.id = lf.chunk_id
          JOIN knowledges k ON k.id = lf.knowledge_id
          WHERE lf.dimension = 1024
          ORDER BY lf.embedding <=> '{q_lit}'::halfvec
        ) t
      )
    );
    """
    filtered_res = run_psql(filtered_and_precision_sql, extra_args=["-v", "ON_ERROR_STOP=1"])
    filtered_data = json.loads(filtered_res.stdout.strip())

    tz_cn = timezone(timedelta(hours=8))
    result = {
        "recorded_at": datetime.now(tz_cn).isoformat(timespec="seconds"),
        "postgres_image": "paradedb/paradedb:v0.25.11-pg17",
        "weknora_image": "wechatopenai/weknora-app:v0.9.1",
        "knowledge_base_id": KB_ID,
        "embed_model": EMBED_MODEL,
        "query_text": QUERY_TEXT,
        "query_dim": len(query_vec),
        "postgres_version": schema_data["postgres_version"],
        "pgvector_version": schema_data["pgvector_version"],
        "embeddings_columns": schema_data["columns"],
        "embeddings_hnsw_indexes": schema_data["vector_indexes"],
        "storage_rows": rows,
        "dimension_constraints": {
            "fixed_vector_1024_insert_1536_error": fixed_error,
            "flex_halfvec_dimension_counts": filtered_data["dimension_counts"],
            "flex_unfiltered_query_error": flex_unfiltered_error,
            "flex_filtered_top3": filtered_data["filtered_top3"],
        },
        "precision_comparison_all6": filtered_data["all6_precision_compare"],
    }
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"已写入 {OUT_PATH.relative_to(ROOT)}")
    print(f"固定维度报错: {fixed_error}")
    print(f"混存不筛报错: {flex_unfiltered_error}")
    max_diff = max(float(x["abs_diff"]) for x in filtered_data["all6_precision_compare"])
    print(f"6条向量 float32 vs halfvec 最大相似度差值: {max_diff:.6f}")


if __name__ == "__main__":
    main()
