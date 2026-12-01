import argparse
import hashlib
import json
import xml.etree.ElementTree as ET
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile


WORD_NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
WORD_TAG = "{" + WORD_NS["w"] + "}"
parser = argparse.ArgumentParser(description="读取实验输入目录中的 Word 段落和表格")
parser.add_argument("filename", nargs="?", default="新版说明.docx",
                    choices=("新版说明.docx", "导出功能说明.docx"), help="要读取的课程样本")
file = Path(__file__).resolve().parent / "输入" / parser.parse_args().filename
source = file.read_bytes()


def paragraph_text(paragraph):
    return "".join(node.text or "" for node in paragraph.findall(".//w:t", WORD_NS))


with ZipFile(BytesIO(source)) as archive:
    document = ET.fromstring(archive.read("word/document.xml"))

body = document.find("w:body", WORD_NS)
if body is None:
    raise ValueError("Word 文档没有正文")

paragraphs_only = [
    text for paragraph in body.findall("w:p", WORD_NS)
    if (text := paragraph_text(paragraph))
]
blocks = []
for element in body:
    if element.tag == WORD_TAG + "p":
        text = paragraph_text(element)
        if text:
            blocks.append({"kind": "paragraph", "text": text})
    elif element.tag == WORD_TAG + "tbl":
        rows = [
            [
                "\n".join(paragraph_text(paragraph) for paragraph in cell.findall("w:p", WORD_NS))
                for cell in row.findall("w:tc", WORD_NS)
            ]
            for row in element.findall("w:tr", WORD_NS)
        ]
        blocks.append({"kind": "table", "rows": rows})

result = {
    "file": f"输入/{file.name}",
    "sha256": hashlib.sha256(source).hexdigest(),
    "paragraphs_only": paragraphs_only,
    "body_blocks": blocks,
}
print(json.dumps(result, ensure_ascii=False, indent=2))
