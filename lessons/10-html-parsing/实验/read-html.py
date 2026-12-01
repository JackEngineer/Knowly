import argparse
import hashlib
import json
from html.parser import HTMLParser
from pathlib import Path


VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SKIPPED_TEXT = {"script", "style"}
OUTSIDE_ARTICLE = {"nav", "aside", "footer"}
parser = argparse.ArgumentParser(description="读取实验输入目录中的网页正文")
parser.add_argument("filename", nargs="?", default="离线功能说明.html",
                    choices=("离线功能说明.html", "导出功能说明.html"), help="要读取的课程样本")
file = Path(__file__).resolve().parent / "输入" / parser.parse_args().filename
source = file.read_bytes()


class TreeBuilder(HTMLParser):
    def __init__(self):
        super().__init__()
        self.root = {"tag": "#document", "attrs": {}, "children": []}
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        node = {"tag": tag, "attrs": dict(attrs), "children": []}
        self.stack[-1]["children"].append(node)
        if tag not in VOID_TAGS:
            self.stack.append(node)

    def handle_endtag(self, tag):
        for depth in range(len(self.stack) - 1, 0, -1):
            if self.stack[depth]["tag"] == tag:
                del self.stack[depth:]
                return

    def handle_data(self, data):
        self.stack[-1]["children"].append(data)


def elements(node):
    for child in node["children"]:
        if isinstance(child, dict):
            yield child
            yield from elements(child)


def find(node, tag):
    return next(element for element in elements(node) if element["tag"] == tag)


def texts(node):
    for child in node["children"]:
        if isinstance(child, str):
            if child.strip():
                yield child.strip()
        elif child["tag"] not in SKIPPED_TEXT:
            yield from texts(child)


def text(node):
    return "".join(texts(node))


builder = TreeBuilder()
builder.feed(source.decode("utf-8"))
document = builder.root
page_url = next(element["attrs"]["href"] for element in elements(document)
                if element["tag"] == "link" and element["attrs"].get("rel") == "canonical")
by_id = {element["attrs"]["id"]: element for element in elements(document) if "id" in element["attrs"]}


def article_blocks(node, tab=None, anchor=None):
    for child in node["children"]:
        if not isinstance(child, dict) or child["tag"] in OUTSIDE_ARTICLE | SKIPPED_TEXT:
            continue
        role = child["attrs"].get("role")
        if role == "tablist":
            continue
        if role == "tabpanel":
            label = text(by_id[child["attrs"]["aria-labelledby"]])
            yield from article_blocks(child, label, child["attrs"]["id"])
        elif child["tag"] in {"h1", "h2", "h3", "p", "li"}:
            block = {"kind": "heading" if child["tag"].startswith("h") else "paragraph", "text": text(child)}
            if tab:
                block |= {"tab": tab, "source": f"{page_url}#{anchor}"}
            yield block
        else:
            yield from article_blocks(child, tab, anchor)


main = find(document, "main")
blocks = list(article_blocks(main))
title = next(block["text"] for block in blocks if block["kind"] == "heading")
result = {
    "file": f"输入/{file.name}",
    "sha256": hashlib.sha256(source).hexdigest(),
    "url": page_url,
    "all_text": list(texts(find(document, "body"))),
    "main_blocks": blocks,
    "records": [
        {"text": f"{title} · {block['tab']}：{block['text']}", "source": block["source"]}
        for block in blocks if "tab" in block
    ],
}
print(json.dumps(result, ensure_ascii=False, indent=2))
