#!/usr/bin/env python3
"""从两张教学帮助页读出资料，比较两种去重规则。"""
import hashlib
import json
import re
from difflib import SequenceMatcher
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FILES = ["详细说明.html", "常见问题.html"]
THRESHOLD = 0.85
BLOCKS = {"section": "资料", "nav": "导航", "footer": "页脚"}


def normalize(text):
    return re.sub(r"[ \t\r\n]+", " ", text).strip(" \t\r\n")


class HelpPage(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.file = file
        self.records = []
        self.current = None
        self.field = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in BLOCKS:
            self.current = {
                "id": f"{self.file}#{attrs['id']}",
                "kind": BLOCKS[tag],
                "version": attrs.get("data-version"),
                "heading": [], "text": [], "raw_text": [],
                "source": f"原件/{self.file}#{attrs['id']}",
            }
        if self.current and tag in ("h2", "p"):
            self.field = "heading" if tag == "h2" else "text"

    def handle_data(self, data):
        if self.current:
            self.current["raw_text"].append(data)
            if self.field:
                self.current[self.field].append(data)

    def handle_endtag(self, tag):
        if tag in ("h2", "p"):
            self.field = None
        if self.current and tag in BLOCKS:
            for field in ("heading", "text", "raw_text"):
                self.current[field] = normalize("".join(self.current[field]))
            if self.current["kind"] != "资料":
                self.current["text"] = self.current["raw_text"]
            self.records.append(self.current)
            self.current = None


def exact_index(cleaned):
    index = {}
    for row in cleaned:
        key = (row["version"], normalize(row["text"]))
        if key not in index:
            index[key] = {"representative": row["id"], "version": key[0],
                          "text": key[1], "sources": []}
        index[key]["sources"].append(row["source"])
    return list(index.values())


def naive_index(cleaned):
    index, merged = [], []
    for row in cleaned:
        for representative in index:
            ratio = SequenceMatcher(None, representative["text"], row["text"], autojunk=False).ratio()
            if ratio >= THRESHOLD:
                representative["sources"].append(row["source"])
                merged.append({"removed": row["id"], "removed_version": row["version"],
                               "representative": representative["representative"],
                               "ratio": ratio, "source": row["source"]})
                break
        else:
            index.append({"representative": row["id"], "version": row["version"],
                          "text": row["text"], "sources": [row["source"]]})
    return index, merged


def run():
    raw, hashes = [], {}
    for file in FILES:
        path = ROOT / "原件" / file
        data = path.read_bytes()
        hashes[f"原件/{file}"] = hashlib.sha256(data).hexdigest()
        page = HelpPage(file)
        page.feed(data.decode("utf-8"))
        page.close()
        raw.extend(page.records)
    cleaned = [{k: row[k] for k in ("id", "kind", "version", "heading", "text", "source")}
               for row in raw if row["kind"] == "资料"]
    exact = exact_index(cleaned)
    naive, merged = naive_index(cleaned)
    comparison = {
        "说明": "两页均为本课自编教材，属于同一个帮助站。此实验比较供检索的记录。",
        "处理顺序": FILES,
        "输入SHA256": hashes,
        "计数单位": "一个 section 是一条资料；每页 nav 和 footer 各合并为一条噪声；main 仅作容器。",
        "条目数": {"原始": len(raw), "资料": len(cleaned), "噪声": len(raw) - len(cleaned),
                   "清洗后": len(cleaned), "精确去重后": len(exact), "相似度去重后": len(naive)},
        "清洗移除": [{"id": row["id"], "kind": row["kind"], "text": row["text"],
                      "source": row["source"]} for row in raw if row["kind"] != "资料"],
        "共同做法": "按原顺序处理，以每组首条记录的版本和正文作为检索内容。sources 记录组内所有原始位置。",
        "精确规则": "版本和规范化空白后的正文都相同才合并。",
        "相似度规则": {"方法": "difflib.SequenceMatcher(None, 代表正文, 当前正文, autojunk=False).ratio()",
                    "阈值": THRESHOLD, "条件": "只比较正文，达到阈值即并入该组。"},
        "相似度合并记录": merged,
        "旧版问题": "旧版导出链接多久失效？",
        "索引中按旧版筛选": {"精确去重": [row for row in exact if row["version"] == "旧版"],
                              "相似度去重": [row for row in naive if row["version"] == "旧版"]},
    }
    return {"原始条目": raw, "清洗条目": cleaned, "精确去重": exact,
            "相似度去重": naive, "对照结果": comparison}


if __name__ == "__main__":
    print(json.dumps(run(), ensure_ascii=False, indent=2))
