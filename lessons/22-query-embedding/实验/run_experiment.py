#!/usr/bin/env python3
"""用本机 Ollama 比较问题编码，保留模型输入、输出与候选排序。"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
from urllib.request import Request, urlopen


HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
SOURCE = REPO / "lessons/13-chunking-basics/实验/原件"
OLLAMA = "http://127.0.0.1:11434"
MODEL = "qwen3-embedding:0.6b"
DIMENSIONS = 1024
INSTRUCTION = "Given a user question about using an app, retrieve passages from the app manual that answer it."
QUESTIONS = {
    "original": "附件没提前下载，飞机上没网还能打开吗？",
    "rephrased": "飞行途中断网，本地没存的文件能查看吗？",
}


def request(path, payload=None):
    body = None if payload is None else json.dumps(payload).encode("utf-8")
    req = Request(OLLAMA + path, data=body, headers={"Content-Type": "application/json"})
    with urlopen(req, timeout=60) as response:
        return json.load(response)


def load_documents():
    documents = []
    specs = [
        ("离线附件说明.txt", r"\n\n", ["offline_open", "offline_condition"]),
        ("知笺使用说明.txt", r"(?=第[一二三四]章)", ["create", "organize", "search", "restore"]),
    ]
    for filename, separator, ids in specs:
        path = SOURCE / filename
        raw = path.read_bytes()
        text = raw.decode("utf-8")
        passages = re.split(separator, text)[1:]
        for doc_id, passage in zip(ids, passages, strict=True):
            passage = passage.strip()
            start = text.index(passage)
            documents.append({
                "id": doc_id,
                "source": path.relative_to(REPO).as_posix(),
                "source_sha256": hashlib.sha256(raw).hexdigest(),
                "start": start,
                "end": start + len(passage),
                "input": passage,
            })
    return documents


def encode(rows):
    result = request("/api/embed", {
        "model": MODEL,
        "input": [row["input"] for row in rows],
        "truncate": False,
    })
    vectors = {}
    for row, vector in zip(rows, result["embeddings"], strict=True):
        norm = math.hypot(*vector)
        if len(vector) != DIMENSIONS or not math.isfinite(norm) or norm == 0:
            raise ValueError(f"模型返回了无效向量：{row['id']}")
        vectors[row["id"]] = vector
    return vectors


def cosine(left, right):
    return math.fsum(a * b for a, b in zip(left, right, strict=True)) / (
        math.hypot(*left) * math.hypot(*right)
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=HERE)
    args = parser.parse_args()

    tag = next(item for item in request("/api/tags")["models"] if item["model"] == MODEL)
    documents = load_documents()
    document_vectors = encode(documents)

    queries = []
    for query_id, question in QUESTIONS.items():
        queries.extend([
            {"id": query_id, "question": question, "input": question, "with_instruction": False},
            {
                "id": f"{query_id}_instructed",
                "question": question,
                "input": f"Instruct: {INSTRUCTION}\nQuery:{question}",
                "with_instruction": True,
            },
        ])
    query_vectors = encode(queries)
    for query in queries:
        scores = {
            doc_id: cosine(query_vectors[query["id"]], vector)
            for doc_id, vector in document_vectors.items()
        }
        query["ranking"] = [
            {"id": doc_id, "cosine_similarity": scores[doc_id]}
            for doc_id in sorted(scores, key=lambda doc_id: (-scores[doc_id], doc_id))
        ]

    evidence = {
        "ollama_version": request("/api/version")["version"],
        "model": {
            "tag": MODEL,
            "digest": tag["digest"],
            "quantization": tag["details"]["quantization_level"],
            "dimensions": DIMENSIONS,
        },
        "instruction": INSTRUCTION,
        "documents": documents,
        "queries": queries,
    }
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "实验回读.json").write_text(
        json.dumps(evidence, ensure_ascii=False, indent=2) + "\n", encoding="utf-8",
    )
    with (args.output_dir / "模型向量.jsonl").open("w", encoding="utf-8") as output:
        for vector_id, vector in (document_vectors | query_vectors).items():
            output.write(json.dumps({"id": vector_id, "vector": vector}, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
