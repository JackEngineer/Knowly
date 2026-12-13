"""从课程原件复算 BM25。加 --postgres 时在专用临时目录实测全文检索。"""
import argparse
import json
import math
import os
from pathlib import Path
import re
import subprocess
import tempfile


HERE = Path(__file__).resolve().parent
LESSONS = HERE.parents[1]
QUERY = ["笔记", "回收站"]
MISS = ["垃圾箱"]
K1, B = 1.2, 0.75


def corpus():
    data = json.loads((LESSONS / "22-query-embedding/实验/实验回读.json").read_text())
    source = LESSONS / "13-chunking-basics/实验/原件"
    manual = (source / "知笺使用说明.txt").read_text()
    offline = (source / "离线附件说明.txt").read_text()
    chunks = {d["id"]: d["text"] for d in data["database"]["documents"]
              if d["knowledge_base_id"] == data["inventory"]["target_kb"]}
    docs = {}
    for line in (HERE / "分词.txt").read_text().splitlines():
        key, *tokens = line.split()
        i = int(key)
        assert i not in docs and tokens
        assert chunks[i].strip() in (offline if i == 56 else manual)
        assert "".join(tokens) == re.sub(r"\W", "", chunks[i]), f"{i} 号分词与原件不符"
        docs[i] = tokens
    assert docs.keys() == chunks.keys() == set(range(51, 57))
    return docs


def stats(docs, terms):
    n = len(docs)
    avgdl = sum(map(len, docs.values())) / n
    df = {t: sum(t in tokens for tokens in docs.values()) for t in terms}
    idf = {t: math.log1p((n - count + 0.5) / (count + 0.5)) for t, count in df.items()}
    return avgdl, df, idf


def contribution(idf, tf, dl, avgdl, b=B):
    return idf * tf * (K1 + 1) / (tf + K1 * (1 - b + b * dl / avgdl))


def rank(docs, terms, b=B):
    avgdl, _, idf = stats(docs, terms)
    rows = []
    for i, tokens in docs.items():
        freq = {t: tokens.count(t) for t in terms}
        if not any(freq.values()):
            continue
        scores = {t: contribution(idf[t], freq[t], len(tokens), avgdl, b) for t in terms}
        rows.append(dict(id=i, tf=freq, contributions={t: round(s, 6) for t, s in scores.items()},
                         score=sum(scores.values())))
    rows.sort(key=lambda row: (-row["score"], row["id"]))
    for row in rows:
        row["score"] = round(row["score"], 6)
    return rows


def replay(docs):
    avgdl, df, idf = stats(docs, QUERY)
    return dict(
        k1=K1, b=B, avgdl=avgdl, df=df, idf={t: round(s, 6) for t, s in idf.items()},
        main=rank(docs, QUERY), miss=rank(docs, MISS), b_zero=rank(docs, QUERY, b=0),
        # 固定全库统计和段长的假设对照，未改写原文。
        tf_at_avgdl=[round(contribution(idf["笔记"], f, avgdl, avgdl), 6) for f in (1, 2, 3)],
        bin_at_33_and_15=[round(contribution(idf["回收站"], 1, dl, avgdl), 6) for dl in (33, 15)],
    )


def postgres(docs):
    """在私有 Unix 套接字上执行，无 TCP 监听，不连接已有库。"""
    env = {k: v for k, v in os.environ.items() if not k.startswith("PG")}
    with tempfile.TemporaryDirectory(dir="/tmp", prefix="knowly24-") as folder:
        data = Path(folder) / "data"
        ctl = ["pg_ctl", "-D", data, "-w", "-s"]
        subprocess.run(["initdb", "-D", data, "--no-sync", "-E", "UTF8", "--locale=en_US.UTF-8",
                        "--auth-local=trust", "--auth-host=reject"],
                       check=True, env=env, stdout=subprocess.DEVNULL)
        subprocess.run([*ctl, "-o", f"-h '' -k {folder}", "-l", Path(folder) / "pg.log", "start"],
                       check=True, env=env)
        try:
            result = subprocess.check_output([
                "psql", "-XAtq", "-h", folder, "-d", "postgres", "-v", "ON_ERROR_STOP=1",
                "-v", "docs=" + json.dumps(docs, ensure_ascii=False),
                "-v", "main=" + " | ".join(QUERY), "-v", "miss=" + " | ".join(MISS),
                "-f", HERE / "baseline.sql",
            ], text=True, env=env)
        finally:
            subprocess.run([*ctl, "stop", "-m", "fast"], check=True, env=env)
    result = json.loads(result)
    # 核对解析后的所有词与位置，防止环境差异导致中文分词不一致。
    assert result.pop("tokens") == {str(i): words for i, words in docs.items()}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--postgres", action="store_true", help="实测 PostgreSQL，核对归档排名")
    parser.add_argument("--record", action="store_true", help="实测两种排序并更新实验回读")
    args = parser.parse_args()
    docs = corpus()
    path = HERE / "实验回读.json"
    saved = {} if args.record else json.loads(path.read_text())
    pg = postgres(docs) if args.postgres or args.record else saved["postgres"]
    report = dict(query=QUERY, miss_query=MISS, lengths={str(i): len(d) for i, d in docs.items()},
                  bm25=replay(docs), postgres=pg)
    if args.record:
        path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    else:
        for key in ("query", "miss_query", "lengths", "bm25"):
            assert report[key] == saved[key], key
        for key in ("main", "miss"):
            assert pg[key] == saved["postgres"][key], key
    print("PostgreSQL", pg["version"], "实测" if args.postgres or args.record else "读取快照")
    for key in ("main", "miss"):
        print(" | ".join(QUERY if key == "main" else MISS))
        print("ts_rank", pg[key])
        print("BM25", report["bm25"][key])


if __name__ == "__main__":
    main()
