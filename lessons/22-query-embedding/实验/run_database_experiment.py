#!/usr/bin/env python3
"""在 WeKnora 本机数据库只读检索固定切片，验证问题编码如何改变排序。"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

from run_experiment import DIMENSIONS, HERE, MODEL, REPO, SOURCE, encode, request


KB_ID = "d6174fa2-40fb-422a-877a-4b74f660789b"
INSTRUCTION = "Given a web search query, retrieve relevant passages that answer the query"
QUESTIONS = {
    "pinned": ("怎样不用搜索就直接找到重要笔记？", 53),
    "recovery": ("笔记误删几天还能恢复？", 55),
    "attachment": ("附件没提前下载，飞机上没网还能打开吗？", 56),
}


def literal(value):
    return "'" + str(value).replace("'", "''") + "'"


def read_database(vectors):
    query_rows = ",\n".join(
        f"({literal(query_id)}, {literal(json.dumps(vector))}::public.vector({DIMENSIONS}))"
        for query_id, vector in vectors.items()
    )
    sql = f"""
    WITH candidates AS MATERIALIZED (
      SELECT e.id AS embedding_id, k.title, c.chunk_index, c.id AS chunk_id,
        c.start_at, c.end_at, c.content AS text, e.content AS indexed_text,
        e.embedding::public.vector({DIMENSIONS}) AS vector
      FROM public.embeddings e
      JOIN public.chunks c ON c.id = e.chunk_id AND c.knowledge_id = e.knowledge_id
      JOIN public.knowledges k ON k.id = e.knowledge_id AND k.knowledge_base_id = e.knowledge_base_id
      WHERE e.knowledge_base_id = {literal(KB_ID)} AND e.dimension = {DIMENSIONS}
    ), query_vectors(id, vector) AS (VALUES {query_rows}),
    distances AS (
      SELECT q.id, c.embedding_id, c.vector <=> q.vector AS cosine_distance
      FROM query_vectors q CROSS JOIN candidates c
    ), rankings AS (
      SELECT id, jsonb_agg(jsonb_build_object(
        'embedding_id', embedding_id, 'cosine_distance', cosine_distance,
        'cosine_similarity', 1 - cosine_distance
      ) ORDER BY cosine_distance, embedding_id) AS ranking
      FROM distances GROUP BY id
    )
    SELECT jsonb_build_object(
      'postgres_version', current_setting('server_version'),
      'pgvector_version', (SELECT extversion FROM pg_extension WHERE extname = 'vector'),
      'read_only', current_setting('transaction_read_only') = 'on',
      'knowledge_base_id', {literal(KB_ID)},
      'knowledge_base_model', (
        SELECT jsonb_build_object('name', m.name, 'source', m.source)
        FROM public.knowledge_bases b JOIN public.models m ON m.id = b.embedding_model_id
        WHERE b.id = {literal(KB_ID)}
      ),
      'documents', (
        SELECT jsonb_agg(to_jsonb(c) - 'vector' || jsonb_build_object('vector', c.vector::text)
          ORDER BY embedding_id)
        FROM candidates c
      ),
      'rankings', (SELECT jsonb_object_agg(id, ranking) FROM rankings)
    );
    """
    command = [
        "docker", "--context", "colima-knowly-weknora", "exec", "-i",
        "-e", "PGOPTIONS=-c default_transaction_read_only=on",
        "WeKnora-postgres", "psql", "-XqAt", "-U", "weknora", "-d", "WeKnora",
        "-v", "ON_ERROR_STOP=1",
    ]
    result = subprocess.run(command, input=sql, capture_output=True, text=True, check=True, timeout=60)
    return json.loads(result.stdout)


def record_sources(documents):
    document_vectors = {}
    for document in documents:
        source = SOURCE / Path(document["title"]).name
        raw = source.read_bytes()
        original = raw.decode("utf-8")
        start, end = document["start_at"], document["end_at"]
        if not 0 <= start < end <= len(original) or original[start:end] != document["text"]:
            raise ValueError(f"切片和原件偏移不一致：{document['embedding_id']}")
        document["source_path"] = source.relative_to(REPO).as_posix()
        document["source_sha256"] = hashlib.sha256(raw).hexdigest()
        document_vectors[f"doc_{document['embedding_id']}"] = json.loads(document.pop("vector"))
    return document_vectors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=HERE)
    args = parser.parse_args()

    queries = []
    for query_id, (text, reference_id) in QUESTIONS.items():
        for with_instruction in (False, True):
            queries.append({
                "id": f"{query_id}_instructed" if with_instruction else query_id,
                "question": text,
                "input": f"Instruct: {INSTRUCTION}\nQuery:{text}" if with_instruction else text,
                "with_instruction": with_instruction,
                "reference_embedding_id": reference_id,
            })

    query_vectors = encode(queries)
    database = read_database(query_vectors)
    if not database["read_only"] or database["knowledge_base_model"]["name"] != MODEL:
        raise ValueError("当前知识库配置与课程实验不一致")
    document_vectors = record_sources(database["documents"])
    rankings = database.pop("rankings")
    for query in queries:
        query["ranking"] = rankings[query["id"]]

    tag = next(item for item in request("/api/tags")["models"] if item["model"] == MODEL)
    evidence = {
        "ollama_version": request("/api/version")["version"],
        "model": {"tag": MODEL, "digest": tag["digest"], "dimensions": DIMENSIONS},
        "instruction": INSTRUCTION,
        **database,
        "queries": queries,
    }

    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "数据库回读.json").write_text(
        json.dumps(evidence, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
    )
    with (args.output_dir / "数据库实验向量.jsonl").open("w", encoding="utf-8") as output:
        for vector_id, vector in (document_vectors | query_vectors).items():
            output.write(json.dumps({"id": vector_id, "vector": vector}, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
