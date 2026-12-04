#!/usr/bin/env python3
import json
import re
from dataclasses import dataclass
from itertools import pairwise
from pathlib import Path


SOURCE = Path(__file__).resolve().parent / "原件" / "知笺使用说明.txt"
QUESTION = "我有一篇笔记已经删了 35 天，还能从回收站恢复吗？如果还在，该怎么操作？"
TERMS = ("回收站", "恢复")
LIMIT = 100
CHAPTER_HEADING = re.compile(r"第[一二三四五六七八九十]+章 ")


@dataclass(frozen=True)
class Entry:
    start_line: int
    end_line: int
    text: str


def build_entries(lines, starts):
    for start, stop in pairwise([*starts, len(lines)]):
        text = "\n".join(lines[start:stop]).rstrip("\n")
        yield Entry(start + 1, start + 1 + text.count("\n"), text)


def retrieve(entries):
    matches = [
        (entry, [term for term in TERMS if term in entry.text])
        for entry in entries
    ]
    matches.sort(key=lambda match: -len(match[1]))
    retrieved = matches[0][0].text if matches and matches[0][1] else ""
    kept = retrieved[:LIMIT]
    return {
        "ranking": [
            {
                "lines": [entry.start_line, entry.end_line],
                "characters": len(entry.text),
                "matched_terms": terms,
            }
            for entry, terms in matches
        ],
        "retrieved_text": retrieved,
        "kept_text": kept,
        "kept_characters": len(kept),
    }


def compare(source):
    lines = source.splitlines()
    chapter_starts = [
        index for index, line in enumerate(lines[1:], start=1)
        if CHAPTER_HEADING.match(line)
    ]
    paragraph_starts = [
        index for index, line in enumerate(lines)
        if line and (index == 0 or not lines[index - 1])
    ]
    return {
        "source": f"原件/{SOURCE.name}",
        "question": QUESTION,
        "terms": TERMS,
        "max_characters": LIMIT,
        "cases": {
            "整份": retrieve(build_entries(lines, [0])),
            "按章": retrieve(build_entries(lines, [0, *chapter_starts])),
            "按段": retrieve(build_entries(lines, paragraph_starts)),
        },
    }


if __name__ == "__main__":
    result = compare(SOURCE.read_text(encoding="utf-8"))
    print(json.dumps(result, ensure_ascii=False, indent=2))
