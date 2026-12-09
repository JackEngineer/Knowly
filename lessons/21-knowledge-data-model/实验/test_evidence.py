"""离线复核真实数据库回读、原件及可从逐条结果重算的指标。"""
import hashlib
import json
import math
from pathlib import Path
import statistics

import pytest

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1] / "13-chunking-basics/实验/原件"


@pytest.fixture(scope="module")
def evidence():
    return json.loads((HERE / "实验回读.json").read_text(encoding="utf-8"))


def test_audit_and_source_offsets(evidence):
    audit = evidence["schema_audit"]
    assert audit["read_only"] is True
    assert audit["server_version_num"] // 10_000 == 17
    assert audit["pgvector_version"] == "0.8.4"
    assert set(audit["tables"]) == {"knowledge_bases", "knowledges", "chunks", "embeddings"}
    assert all(count > 0 for count in audit["row_counts"].values())
    for relation in audit["tables"].values():
        assert relation["columns"] and relation["indexes"]
        assert isinstance(relation["foreign_keys"], list)
    embeddings = audit["tables"]["embeddings"]
    assert {"chunk_id", "knowledge_id", "knowledge_base_id", "embedding", "dimension"} <= {
        column["name"] for column in embeddings["columns"]
    }
    assert any("USING hnsw" in index and "1024" in index for index in embeddings["indexes"])
    assert audit["total_1024_rows"] >= len(audit["rows"]) >= 2
    assert {row["title"] for row in audit["rows"]} >= {"知笺使用说明.txt", "离线附件说明.txt"}
    for row in audit["rows"]:
        source = (SOURCE / row["title"]).read_text(encoding="utf-8")
        assert row["knowledge_base_id"] == audit["kb_id"]
        assert row["chunk_id"] and row["knowledge_id"]
        assert row["vector_dimension"] == 1024
        assert 0 <= row["start_at"] < row["end_at"] <= len(source)
        assert row["text"] == source[row["start_at"]:row["end_at"]]
        assert row["content_hash"] == hashlib.sha256(row["text"].encode()).hexdigest()
        assert row["source_sha256"] == hashlib.sha256(source.encode()).hexdigest()


def test_storage_comparison(evidence):
    storage = evidence["storage_comparison"]
    assert evidence["environment"]["seed"] == 20261209
    assert evidence["environment"]["storage_type"] == "halfvec(1024)"
    assert storage["flat"]["rows"] == 20_000
    assert {table: stats["rows"] for table, stats in storage["split"].items()} == {
        "tmp_knowledge_bases": 2, "tmp_documents": 500, "tmp_chunks": 20_000, "tmp_embeddings": 20_000
    }
    for relation in (storage["flat"], *storage["split"].values()):
        assert 0 < relation["heap_bytes"] <= relation["table_bytes"]
        assert relation["index_bytes"] > 0
        assert relation["total_bytes"] == relation["table_bytes"] + relation["index_bytes"]
    for key, value in storage["split_totals"].items():
        assert value == sum(relation[key] for relation in storage["split"].values())
    metadata = storage["metadata"]
    assert 1500 <= metadata["min_logical_bytes"] <= metadata["max_logical_bytes"] <= 2048
    assert metadata["min_copies"] == metadata["max_copies"] == metadata["repeat_factor"] == 40
    assert metadata["min_split_chunks"] == metadata["max_split_chunks"] == 40
    assert metadata["distinct_vectors"] == 20_000
    assert metadata["flat_bytes"] == 40 * metadata["split_bytes"]
    assert 10 < metadata["eligible_chunks"] < 20_000


def test_update_amplification(evidence):
    updates = evidence["update_amplification"]
    expected = {
        "flat_metadata": 2000, "split_metadata": 50, "flat_status": 2000,
        "split_document_status": 50, "split_embedding_status": 2000,
    }
    for label, count in expected.items():
        write = updates[label]
        assert write["rows"] == count and write["ms"] > 0
        assert write["heap_bytes_after"] >= write["heap_bytes_before"] > 0
        assert write["buffers"]["local_dirtied"] > 0
        assert write["buffers"]["shared_hit"] >= 0
        assert write["buffers"]["shared_dirtied"] >= 0
        assert write["accessed_blocks"] >= write["read_blocks"] >= 0
    assert updates["split_status_total"]["rows"] == 2050
    assert updates["split_status_total"]["ms"] == pytest.approx(
        updates["split_document_status"]["ms"] + updates["split_embedding_status"]["ms"]
    )
    assert updates["status_mismatches"] == 0


def test_ghost_vector_and_cascade(evidence):
    case = evidence["orphan_and_cascade"]
    assert case["unsafe_deleted"] == case["cascade_deleted"] == 1
    assert case["unsafe_before"]["fixture_id"] == case["unsafe_after"]["fixture_id"] == 57
    assert case["unsafe_before"]["joined_document_id"] == 502
    assert case["unsafe_after"]["joined_document_id"] is None
    assert case["cascade_before"]["doc_version"] == 1
    assert case["cascade_before"]["chunk_content"] == case["simulated_retired_text"]
    assert case["orphans_before"] == {"unsafe": 0, "split": 0, "old_chunks": 1, "old_embeddings": 1}
    assert case["orphans_after"] == {"unsafe": 1, "split": 0, "old_chunks": 0, "old_embeddings": 0}
    current = case["cascade_after"]
    source = next(row for row in evidence["schema_audit"]["rows"] if row["embedding_id"] == 56)
    assert current["fixture_id"] == 56 and current["doc_version"] == 2
    assert current["chunk_content"] == source["text"]
    assert current["content_hash"] == source["content_hash"]
    assert (current["start_at"], current["end_at"]) == (source["start_at"], source["end_at"])
    assert 0 <= case["unsafe_after"]["distance"] < current["distance"] <= 2


def test_model_upgrade_and_rollback(evidence):
    upgrade = evidence["model_upgrade"]
    assert upgrade["version_counts"] == {"model_v1": 20_000, "model_v2": 20_000}
    assert upgrade["rewritten_rows"] == 0
    for table, count in (("tmp_documents", 500), ("tmp_chunks", 20_000)):
        snapshots = upgrade["unchanged_relations"][table]
        assert snapshots["before"] == snapshots["after"]
        assert snapshots["after"]["rows"] == count
        assert len(snapshots["after"]["tuple_fingerprint"]) == 32
    top = upgrade["query_top10"]
    assert len(set(top["before"])) == 10
    assert top["before"] == top["switch"] == top["rollback"]
    for event in ("split_insert", "flat_backfill"):
        assert upgrade[event]["rows"] == 20_000 and upgrade[event]["ms"] > 0
    sizes = upgrade["flat_total_bytes"]
    assert 0 < sizes["before"] == sizes["added"] < sizes["after"]


@pytest.mark.parametrize("mode", ["flat", "split", "exact"])
def test_query_benchmark(evidence, mode):
    bench = evidence["join_query_benchmark"]
    assert (bench["query_count"], bench["ef_search"], bench["limit"]) == (30, 40, 10)
    assert bench["filter"] == {"kb_id": 1, "doc_status": "active"}
    summary = bench[mode]
    runs = summary["runs"]
    assert [r["query_id"] for r in runs] == list(range(1, 31))
    for run, truth in zip(runs, bench["exact"]["runs"], strict=True):
        assert 0 < len(set(run["ids"])) == run["rows"] <= 10
        assert run["ms"] > 0 and run["accessed_blocks"] >= run["read_blocks"] >= 0
        assert run["recall_at_10"] == len(set(run["ids"]) & set(truth["ids"])) / 10
        plan = run["plan_nodes"]
        relations = {node.get("Relation Name") for node in plan}
        indexes = {node.get("Index Name") for node in plan}
        if mode == "flat":
            assert "flat_hnsw" in indexes
            assert {"tmp_flat_chunks", "tmp_queries"} <= relations
            assert not any("Join Type" in node for node in plan)
        elif mode == "split":
            assert {"split_hnsw", "tmp_chunks_pkey", "tmp_documents_pkey"} <= indexes
            assert {"tmp_embeddings", "tmp_chunks", "tmp_documents"} <= relations
            assert sum("Join Type" in node for node in plan) == 2
        else:
            assert run["rows"] == 10 and run["recall_at_10"] == 1
            assert any(node.get("Relation Name") == "tmp_flat_chunks" and node["Node Type"] == "Seq Scan"
                       for node in plan)
    assert summary["median_ms"] == statistics.median(r["ms"] for r in runs)
    assert summary["p95_ms"] == sorted(r["ms"] for r in runs)[math.ceil(0.95 * len(runs)) - 1]
    assert summary["median_accessed_blocks"] == statistics.median(r["accessed_blocks"] for r in runs)
    assert summary["median_read_blocks"] == statistics.median(r["read_blocks"] for r in runs)
    assert summary["mean_recall_at_10"] == statistics.mean(r["recall_at_10"] for r in runs)
