#!/usr/bin/env python3
"""离线核验实际输入、原件溯源、六个完整排名和缩放恒等关系。"""
from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
import struct
import unittest

ROOT = Path(__file__).resolve().parents[3]
EXP_DIR = Path(__file__).resolve().parent
SOURCE_DIR = ROOT / 'lessons/13-chunking-basics/实验/原件'
EXPECTED_IDS = set(range(51, 57))
BASE_RANKING = [56, 54, 53, 52, 55, 51]
TOL = 3e-6  # pgvector float32 累加与 Python double 重算的差异；最小排序间隔约 4e-4。


def f32(x: float) -> float:
    return struct.unpack('f', struct.pack('f', x))[0]


def norm(v: list[float]) -> float:
    return math.sqrt(math.fsum(x*x for x in v))


class Lesson17EvidenceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.data = json.loads((EXP_DIR / '实验回读.json').read_text())
        cls.inputs = json.loads((EXP_DIR / cls.data['vector_input_file']).read_text())
        cls.query = [f32(x) for x in cls.inputs['query']]
        cls.vectors = {r['id']: [f32(x) for x in r['vector']] for r in cls.inputs['rows']}
        cls.stored = {r['id']: r['stored_vector_text'] for r in cls.inputs['rows']}

    def test_actual_inputs_and_source_provenance(self) -> None:
        d = self.data
        self.assertIn('PostgreSQL 17.11', d['postgres_version'])
        self.assertEqual(d['pgvector_version'], '0.8.4')
        self.assertEqual(d['query_text'], '附件没提前下载，飞机上没网还能打开吗？')
        self.assertEqual(d['query_dim'], 1024)
        self.assertEqual(d['embed_model'], 'qwen3-embedding:0.6b')
        self.assertEqual(len(d['model_digest']), 64)
        self.assertTrue(d['ollama_version'])
        self.assertIn('halfvec_cosine_ops', d['hnsw_index_1024']['index_def'])
        self.assertEqual(hashlib.sha256((EXP_DIR / d['vector_input_file']).read_bytes()).hexdigest(), d['vector_input_sha256'])
        self.assertEqual(len(self.inputs['rows']), 6)
        self.assertEqual(set(self.vectors), EXPECTED_IDS)
        self.assertEqual(len(d['stored_halfvec_rows']), 6)
        self.assertEqual({r['id'] for r in d['stored_halfvec_rows']}, EXPECTED_IDS)
        self.assertEqual(self.inputs['request'], {
            'model': d['embed_model'],
            'input': [d['query_text']] + [r['indexed_text'] for r in d['stored_halfvec_rows']],
            'truncate': False,
        })
        self.assertEqual(self.inputs['response_model'], d['embed_model'])
        self.assertTrue(d['database_snapshot_unchanged'])
        self.assertTrue(all(math.isfinite(x) for x in self.query))
        self.assertEqual(len(self.query), 1024)
        self.assertAlmostEqual(d['query_l2_norm'], norm(self.query), delta=TOL)
        self.assertAlmostEqual(norm(self.query), 1, delta=TOL)
        previous = json.loads((ROOT / 'lessons/15-vector-databases/实验/平台回读.json').read_text())
        old_hashes = {r['chunk_id']: r['vector_sha256'] for r in previous['after']['vector_store']['rows']}
        for row in d['stored_halfvec_rows']:
            with self.subTest(id=row['id']):
                path = SOURCE_DIR / row['knowledge_title']
                self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), d['source_sha256'][path.name])
                text = path.read_text()
                self.assertTrue(0 <= row['start_at'] < row['end_at'] <= len(text))
                self.assertEqual(text[row['start_at']:row['end_at']], row['chunk_content'])
                self.assertEqual(row['indexed_text'], row['knowledge_title'] + '\n' + row['chunk_content'].strip())
                raw = self.stored[row['id']]
                self.assertEqual(hashlib.sha256(raw.encode()).hexdigest(), row['vector_sha256'])
                self.assertEqual(row['vector_sha256'], old_hashes[row['chunk_id']])
                stored = json.loads(raw)
                vector = self.vectors[row['id']]
                self.assertEqual(row['dimension'], 1024)
                self.assertEqual(len(stored), 1024)
                self.assertEqual(len(vector), 1024)
                self.assertTrue(all(math.isfinite(x) for x in stored + vector))
                self.assertAlmostEqual(norm(stored), row['halfvec_l2_norm'], delta=5e-7)
                self.assertAlmostEqual(norm(vector), 1, delta=TOL)
                # halfvec 量化有损，不要求与实时 float32 坐标逐位相同。
                self.assertLess(max(abs(a-b) for a, b in zip(stored, vector)), 1e-3)

    def test_all_metrics_from_actual_coordinates(self) -> None:
        q = self.query
        for group in ['normalized_experiment', 'unnormalized_experiment']:
            exp = self.data[group]
            self.assertEqual(len(exp['metrics']), 6)
            self.assertEqual({r['id'] for r in exp['metrics']}, EXPECTED_IDS)
            for row in exp['metrics']:
                with self.subTest(group=group, id=row['id']):
                    scale = 3 if group == 'unnormalized_experiment' and row['id'] == 54 else 1
                    self.assertEqual(row['scale_factor'], scale)
                    v = [f32(x*scale) for x in self.vectors[row['id']]]
                    dot = math.fsum(a*b for a, b in zip(q, v))
                    cosine = dot / (norm(q)*norm(v))
                    l2_sq = math.fsum((a-b)**2 for a, b in zip(q, v))
                    expected = {
                        'l2_norm': norm(v), 'dot_product': dot, 'neg_inner_product': -dot,
                        'cosine_similarity': cosine, 'cosine_distance': 1-cosine,
                        'l2_distance': math.sqrt(l2_sq), 'l2_distance_sq': l2_sq,
                        'two_times_cosine_dist': 2*(1-cosine),
                    }
                    for field, value in expected.items():
                        self.assertAlmostEqual(row[field], value, delta=TOL, msg=f'{group} {row["id"]} {field}')
                    self.assertAlmostEqual(row['l2_distance']**2, norm(v)**2 + norm(q)**2 - 2*row['dot_product'], delta=TOL)

    def test_all_six_complete_rankings(self) -> None:
        expected = {
            'normalized_experiment': {k: BASE_RANKING for k in ['cosine', 'dot_product', 'l2']},
            'unnormalized_experiment': {
                'cosine': BASE_RANKING,
                'dot_product': [54, 56, 53, 52, 55, 51],
                'l2': [56, 53, 52, 55, 51, 54],
            },
        }
        for group, rankings in expected.items():
            exp = self.data[group]
            self.assertEqual(exp['rankings'], rankings)
            for metric, field in [('cosine', 'cosine_distance'), ('dot_product', 'neg_inner_product'), ('l2', 'l2_distance')]:
                by_value = [r['id'] for r in sorted(exp['metrics'], key=lambda r: (r[field], r['id']))]
                self.assertEqual(exp['rankings'][metric], by_value)
                self.assertEqual(len(by_value), 6)
                self.assertEqual(set(by_value), EXPECTED_IDS)

    def test_unit_and_positive_scaling_identities_for_every_row(self) -> None:
        base = {r['id']: r for r in self.data['normalized_experiment']['metrics']}
        scaled = self.data['unnormalized_experiment']
        self.assertEqual(scaled['scaled_row_id'], 54)
        self.assertEqual(scaled['scale_factor'], 3)
        for r in scaled['metrics']:
            a = base[r['id']]
            s = 3 if r['id'] == 54 else 1
            self.assertAlmostEqual(a['dot_product'], a['cosine_similarity'], delta=TOL)
            self.assertAlmostEqual(a['l2_distance_sq'], 2*a['cosine_distance'], delta=TOL)
            self.assertAlmostEqual(r['cosine_distance'], a['cosine_distance'], delta=TOL)
            self.assertAlmostEqual(r['cosine_similarity'], a['cosine_similarity'], delta=TOL)
            self.assertAlmostEqual(r['dot_product'], s*a['dot_product'], delta=TOL)
            self.assertAlmostEqual(r['neg_inner_product'], s*a['neg_inner_product'], delta=TOL)
            self.assertAlmostEqual(r['l2_norm'], s*a['l2_norm'], delta=TOL)
            self.assertAlmostEqual(r['l2_distance_sq'], s*s*a['l2_norm']**2 + norm(self.query)**2 - 2*s*a['dot_product'], delta=1e-5)
            self.assertAlmostEqual(r['neg_inner_product'], -r['dot_product'], delta=TOL)
            self.assertAlmostEqual(r['cosine_similarity'], 1-r['cosine_distance'], delta=TOL)
            if s == 1:
                for field in ['l2_norm', 'cosine_distance', 'dot_product', 'l2_distance']:
                    self.assertAlmostEqual(r[field], a[field], delta=TOL)

    def test_identical_queries_with_explicit_settings_and_observed_plans(self) -> None:
        plans = self.data['index_operator_match_experiment']
        self.assertEqual(set(plans), {'normal_settings', 'enable_seqscan_off'})
        for metric, op in [('cosine', '<=>'), ('dot_product', '<#>'), ('l2', '<->')]:
            normal = plans['normal_settings'][metric]
            forced = plans['enable_seqscan_off'][metric]
            self.assertEqual(normal['query_sql'], forced['query_sql'])
            self.assertIn(f" {op} '{'[' + ','.join(repr(x) for x in self.inputs['query']) + ']'}'::halfvec(1024)", normal['query_sql'])
            self.assertIn('WHERE dimension = 1024', normal['query_sql'])
            self.assertNotIn('knowledge_base_id', normal['query_sql'])
            self.assertEqual(normal['settings']['enable_seqscan'], 'on')
            self.assertEqual(forced['settings']['enable_seqscan'], 'off')
            self.assertEqual({k: v for k, v in normal['settings'].items() if k != 'enable_seqscan'}, {k: v for k, v in forced['settings'].items() if k != 'enable_seqscan'})
            for p in [normal, forced]:
                self.assertEqual(p['settings']['transaction_read_only'], 'on')
                self.assertEqual(p['settings']['default_transaction_read_only'], 'on')
                def walk(node):
                    return [node] + [n for child in node.get('Plans', []) for n in walk(child)]
                nodes = walk(p['explain_json']['Plan'])
                self.assertEqual(p['uses_seq_scan'], any(n['Node Type'] == 'Seq Scan' for n in nodes))
                self.assertEqual(p['uses_hnsw_index'], any(n.get('Index Name') == 'embeddings_embedding_idx_1024' for n in nodes))
            self.assertTrue(normal['uses_seq_scan'])
            self.assertFalse(normal['uses_hnsw_index'])
            self.assertEqual(forced['uses_hnsw_index'], metric == 'cosine')
            self.assertEqual(forced['uses_seq_scan'], metric != 'cosine')


if __name__ == '__main__':
    unittest.main()
