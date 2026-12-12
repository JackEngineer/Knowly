"""只读重算第22课向量快照，对照截断与人为排除。"""
import json
from math import hypot, sumprod
from pathlib import Path

HERE = Path(__file__).resolve().parent


def replay():
    snapshot = HERE.parents[1] / '22-query-embedding/实验/实验回读.json'
    data = json.loads(snapshot.read_text())
    source = HERE.parents[1] / '13-chunking-basics/实验/原件/知笺使用说明.txt'
    docs = [d for d in data['database']['documents']
            if d['knowledge_base_id'] == data['inventory']['target_kb']]
    query = data['queries']['recovery_instructed']
    assert len(docs) == 6 and len(query) == 1024
    for doc in docs:
        if doc['id'] in (54, 55):
            assert doc['text'].strip() in source.read_text()
        vector = doc['vector']
        doc['score'] = sumprod(query, vector) / (hypot(*query) * hypot(*vector))
    docs.sort(key=lambda d: (-d['score'], d['id']))
    rows = []
    for k, excluded in [(1, None), (2, None), (6, None), (6, 55)]:
        found = [d for d in docs if d['id'] != excluded][:k]
        rows.append(dict(k=k, excluded=excluded, ids=[d['id'] for d in found],
                         scores=[round(d['score'], 6) for d in found],
                         chars=sum(len(d['text']) for d in found),
                         deadline=any('未满 30 天' in d['text'] for d in found)))
    return rows


if __name__ == '__main__':
    (HERE / '实验回读.json').write_text(json.dumps(replay(), indent=2) + '\n')
