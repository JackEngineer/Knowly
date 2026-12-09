#!/usr/bin/env python3
"""读取本机 WeKnora 向量，比较查询指令、文档指令和模拟错位。"""

from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import platform
import subprocess
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen


HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
SOURCE = REPO / "lessons/13-chunking-basics/实验/原件"
OUTPUT = HERE / "实验回读.json"
DOCKER = ["docker", "--context", "colima-knowly-weknora"]
PSQL = DOCKER + [
    "exec", "-i", "-e", "PGOPTIONS=-c default_transaction_read_only=on",
    "WeKnora-postgres", "psql", "-XqAt", "-U", "weknora", "-d", "WeKnora",
    "-v", "ON_ERROR_STOP=1",
]
KB_ID = "d6174fa2-40fb-422a-877a-4b74f660789b"
OLLAMA = "http://127.0.0.1:11434"
MODEL = "qwen3-embedding:0.6b"
DIMENSIONS = 1024
MODEL_CARD = "https://huggingface.co/Qwen/Qwen3-Embedding-0.6B"
INSTRUCTION = "Given a web search query, retrieve relevant passages that answer the query"
QUESTIONS = {
    "pinned": "怎样不用搜索就直接找到重要笔记？",
    "noisy": "你好麻烦问一下，我等会上飞机没网了，那个附件我没提前下载，现在还能直接打开看吗？谢谢",
    "short": "附件没提前下载，飞机上没网还能打开吗？",
    "recovery": "笔记误删几天还能恢复？",
}
TARGETS = {"pinned": [53], "noisy": [56], "short": [56], "recovery": [55, 54]}
SOURCE_CHECKS = {
    "internal/types/knowledgebase.go": 'json:"embedding_model_id"',
    "internal/types/model.go": 'json:"embedding_parameters"',
    "internal/application/service/knowledgebase_search.go":
        "GetEmbeddingModel(ctx, kb.EmbeddingModelID)",
    "internal/models/embedding/embedder.go": "m.Parameters.EmbeddingParameters.Dimension",
}
SNAPSHOT_SQL = """
WITH candidates AS (
  SELECT e.id, e.knowledge_base_id, e.knowledge_id, e.chunk_id, e.dimension,
         public.vector_dims(e.embedding) AS actual_dimensions,
         e.is_enabled, e.source_id, e.source_type, e.tag_id, e.content AS indexed_text,
         e.embedding::text AS vector, c.chunk_index, c.start_at, c.end_at,
         c.content AS text, k.title, k.embedding_model_id AS knowledge_model_id
  FROM public.embeddings e
  LEFT JOIN public.chunks c ON c.id = e.chunk_id
  LEFT JOIN public.knowledges k ON k.id = e.knowledge_id
  WHERE public.vector_dims(e.embedding) = 1024
), bindings AS (
  SELECT b.id AS knowledge_base_id, b.name AS knowledge_base_name,
         b.embedding_model_id, m.id AS model_id, m.name AS model_name,
         m.type AS model_type, m.source AS model_source,
         m.parameters #> '{embedding_parameters,dimension}' AS model_dimension
  FROM public.knowledge_bases b
  LEFT JOIN public.models m ON m.id = b.embedding_model_id
  WHERE b.id IN (SELECT knowledge_base_id FROM candidates)
)
SELECT jsonb_build_object(
  'postgres_version', current_setting('server_version'),
  'pgvector_version', (SELECT extversion FROM pg_extension WHERE extname = 'vector'),
  'read_only', current_setting('transaction_read_only') = 'on',
  'database', current_database(),
  'documents', (SELECT jsonb_agg(to_jsonb(c) ORDER BY id) FROM candidates c),
  'bindings', (SELECT jsonb_agg(to_jsonb(b) ORDER BY knowledge_base_id) FROM bindings b)
);
"""


def command(args, sql=None):
    result = subprocess.run(args, input=sql, capture_output=True, text=True, timeout=60)
    if result.returncode:
        raise RuntimeError(result.stderr.strip())
    return result.stdout.strip()


def read_only_sql(sql):
    return json.loads(command(PSQL, "BEGIN READ ONLY;\n" + sql + "\nROLLBACK;\n"))


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def read_snapshot():
    snapshot = read_only_sql(SNAPSHOT_SQL)
    if not snapshot["read_only"]:
        raise RuntimeError("数据库事务必须是只读")
    for row in snapshot["documents"]:
        row["vector"] = json.loads(row["vector"])
        if row["knowledge_base_id"] == KB_ID:
            path = SOURCE / Path(row["title"]).name
            raw = path.read_bytes()
            if raw.decode("utf-8")[row["start_at"]:row["end_at"]] != row["text"]:
                raise ValueError(f"切片 #{row['id']} 与原件偏移不一致")
            row["source_path"] = path.relative_to(REPO).as_posix()
            row["source_sha256"] = sha256(raw)
    return snapshot


def request(path, payload=None):
    body = None if payload is None else json.dumps(payload).encode()
    req = Request(OLLAMA + path, data=body, headers={"Content-Type": "application/json"})
    with urlopen(req, timeout=120) as response:
        return json.load(response)


def instructed(text):
    return f"Instruct: {INSTRUCTION}\nQuery:{text}"


def encode(inputs):
    result = request("/api/embed", {"model": MODEL, "input": inputs, "truncate": False})
    if result["model"] != MODEL or len(result["embeddings"]) != len(inputs):
        raise RuntimeError("Ollama 返回的模型或向量数量不符")
    return result["embeddings"]


def cosine(left, right):
    return math.fsum(a * b for a, b in zip(left, right, strict=True)) / (
        math.hypot(*left) * math.hypot(*right)
    )


def rotate(vector):
    """相邻维度两两旋转 90°，每对 (x, y) 映射为 (-y, x)。"""
    return [value for x, y in zip(vector[::2], vector[1::2], strict=True) for value in (-y, x)]


def rank(query, vectors):
    scores = [(doc_id, cosine(query, vector)) for doc_id, vector in vectors.items()]
    scores.sort(key=lambda item: (-item[1], item[0]))
    return [
        {"rank": position, "id": doc_id, "similarity": score, "distance": 1 - score}
        for position, (doc_id, score) in enumerate(scores, 1)
    ]


def compare(results, before, after, targets):
    first = results[before]["ranking"]
    second = results[after]["ranking"]
    first_by_id = {row["id"]: row for row in first}
    second_by_id = {row["id"]: row for row in second}
    return {
        "before": before,
        "after": after,
        "top1_top2_gap_delta": (second[0]["similarity"] - second[1]["similarity"])
        - (first[0]["similarity"] - first[1]["similarity"]),
        "targets": [
            {
                "id": doc_id,
                "rank_before": first_by_id[doc_id]["rank"],
                "rank_after": second_by_id[doc_id]["rank"],
                "rank_delta": second_by_id[doc_id]["rank"] - first_by_id[doc_id]["rank"],
                "similarity_delta": second_by_id[doc_id]["similarity"] - first_by_id[doc_id]["similarity"],
                "distance_delta": second_by_id[doc_id]["distance"] - first_by_id[doc_id]["distance"],
            }
            for doc_id in targets
        ],
    }


def source_evidence():
    root = REPO / "WeKnora"
    if not root.is_dir():
        return None
    matches = []
    for relative, needle in SOURCE_CHECKS.items():
        path = root / relative
        for number, line in enumerate(path.read_text().splitlines(), 1):
            if needle in line:
                matches.append({"path": path.relative_to(REPO).as_posix(),
                                "line": number, "text": line.strip()})
    return {"version_file": (root / "VERSION").read_text().strip(), "matches": matches}


def pg_distances(query, vectors):
    # 只将已验证的数值向量转为 pgvector 字面量，供只读 SELECT 复算。
    def vector_sql(vector):
        return "'" + json.dumps(vector, allow_nan=False) + "'::public.vector(1024)"

    rows = ", ".join(f"({doc_id}, {vector_sql(vector)})" for doc_id, vector in vectors.items())
    return read_only_sql(f"""
        SELECT jsonb_object_agg(id, v <=> {vector_sql(query)})
        FROM (VALUES {rows}) AS sample(id, v);
    """)


def collect():
    database = read_snapshot()
    catalog = {row["id"]: row for row in database["documents"]}
    local = {doc_id: row["vector"] for doc_id, row in catalog.items()
             if row["knowledge_base_id"] == KB_ID}
    full = {doc_id: row["vector"] for doc_id, row in catalog.items()}
    binding = next(row for row in database["bindings"] if row["knowledge_base_id"] == KB_ID)
    if (binding["model_name"], binding["model_dimension"]) != (MODEL, DIMENSIONS):
        raise ValueError("知笺库的模型绑定与实验设置不符")

    inputs = {f"{name}_{variant}": text for name, question in QUESTIONS.items()
              for variant, text in (("bare", question), ("instructed", instructed(question)))}
    indexed = {doc_id: catalog[doc_id]["indexed_text"] for doc_id in local}
    variants = {"reencoded_bare": indexed,
                "reencoded_instructed": {doc_id: instructed(text) for doc_id, text in indexed.items()}}
    queries = dict(zip(inputs, encode(list(inputs.values())), strict=True))
    encoded = {name: dict(zip(texts, encode(list(texts.values())), strict=True))
               for name, texts in variants.items()}
    vectors = {"stored_local": local, "stored_full": full, **encoded,
               "rotated_local": {doc_id: rotate(vector) for doc_id, vector in local.items()}}
    queries["pinned_rotated"] = rotate(queries["pinned_instructed"])
    for vector in [*queries.values(), *(v for group in vectors.values() for v in group.values())]:
        norm = math.hypot(*vector)
        if len(vector) != DIMENSIONS or not math.isfinite(norm) or norm == 0:
            raise ValueError("发现非 1024 维、零向量或非有限向量")

    cases = {name: (name, "stored_local") for name in inputs}
    cases.update({
        "full_bare": ("pinned_bare", "stored_full"),
        "full_instructed": ("pinned_instructed", "stored_full"),
        "document_bare": ("pinned_instructed", "reencoded_bare"),
        "document_instructed": ("pinned_instructed", "reencoded_instructed"),
        "cross_space": ("pinned_instructed", "rotated_local"),
        "both_rotated": ("pinned_rotated", "rotated_local"),
    })
    results = {name: {"query": query, "corpus": corpus, "ranking": rank(queries[query], vectors[corpus])}
               for name, (query, corpus) in cases.items()}
    for name in ("pinned_instructed", "cross_space", "both_rotated"):
        result = results[name]
        result["pgvector_distances"] = pg_distances(
            queries[result["query"]], vectors[result["corpus"]],
        )

    comparisons = [
        (f"{name}_bare", f"{name}_instructed", targets) for name, targets in TARGETS.items()
    ] + [
        ("short_bare", "noisy_bare", [56]),
        ("short_instructed", "noisy_instructed", [56]),
        ("document_bare", "document_instructed", [53]),
        ("pinned_instructed", "cross_space", [53]),
        ("pinned_instructed", "both_rotated", [53]),
        ("full_bare", "full_instructed", [53]),
        ("pinned_bare", "full_bare", [53]),
        ("pinned_instructed", "full_instructed", [53]),
    ]
    tag = next(row for row in request("/api/tags")["models"] if row["name"] == MODEL)
    containers = ["WeKnora-app", "WeKnora-postgres"]
    images = command(DOCKER + ["inspect", "--format", "{{.Config.Image}}", *containers]).splitlines()
    return {
        "captured_at": datetime.now(timezone.utc).isoformat(),
        "environment": {
            "python": platform.python_version(),
            "ollama": request("/api/version")["version"],
            "model": {**tag, "dimensions": DIMENSIONS},
            "container_images": dict(zip(containers, images, strict=True)),
            "database_command": PSQL,
        },
        "database": database,
        "inventory": {
            "total": len(catalog), "target_count": len(local), "target_kb": KB_ID,
            "by_knowledge_base_id": dict(Counter(row["knowledge_base_id"] for row in catalog.values())),
        },
        "source": source_evidence(),
        "instruction": {"model_card": MODEL_CARD, "template": instructed("{question}")},
        "query_inputs": inputs,
        "queries": queries,
        "document_variants": {
            name: {doc_id: {"input": text, "vector": encoded[name][doc_id]}
                   for doc_id, text in texts.items()}
            for name, texts in variants.items()
        },
        "simulation": "相邻维度确定性正交旋转 (x,y)→(-y,x)，仅模拟另一坐标系，未调用第二模型。",
        "results": results,
        "comparisons": [compare(results, *comparison) for comparison in comparisons],
    }


def main():
    evidence = collect()
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=HERE, delete=False) as output:
        temporary = Path(output.name)
        try:
            json.dump(evidence, output, ensure_ascii=False, separators=(",", ":"))
            output.write("\n")
            output.close()
            temporary.replace(OUTPUT)
        finally:
            temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
