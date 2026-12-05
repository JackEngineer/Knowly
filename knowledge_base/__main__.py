"""从课程原稿建立可追溯原文的离线全文索引。"""

import argparse
from dataclasses import dataclass
from pathlib import Path
import re
import sqlite3
import sys
import unicodedata


ROOT = Path(__file__).resolve().parents[1]
INDEX_APPLICATION_ID = 0x4B4E4F57
HAN = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\U00020000-\U000323af]+")
WORDS = re.compile(r"[^\W_]+", re.UNICODE)
HEADING = re.compile(r"^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$")
FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})(.*)$")


@dataclass(frozen=True)
class Chunk:
    source: str
    section: str
    start_line: int
    end_line: int
    text: str


def terms(text, *, query=False):
    """汉字用相邻双字，单字查询使用独立的单字词项。"""
    normalized = unicodedata.normalize("NFKC", text).casefold()
    result = []
    position = 0
    for match in HAN.finditer(normalized):
        result.extend(WORDS.findall(normalized[position:match.start()]))
        run = match.group()
        if not query or len(run) == 1:
            result.extend("c" + character for character in run)
        result.extend("h" + run[index:index + 2] for index in range(len(run) - 1))
        position = match.end()
    result.extend(WORDS.findall(normalized[position:]))
    return result


def source_label(path):
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return str(path)


def read_chunks(path):
    with path.open(encoding="utf-8", newline="") as stream:
        lines = stream.readlines()
    chunks = []
    headings = []
    start = 0
    pending = []
    fence = None
    markdown = path.suffix.lower() == ".md"

    def flush():
        nonlocal pending, start
        while pending and not pending[-1].strip():
            pending.pop()
        if pending:
            chunks.append(Chunk(source_label(path), " / ".join(label for _, label in headings) or path.stem,
                                start + 1, start + len(pending), "".join(pending)))
        pending = []

    for index, line in enumerate(lines):
        stripped = line.rstrip("\r\n")
        marker = FENCE.match(stripped) if markdown else None
        if fence:
            pending.append(line)
            if marker and marker[1][0] == fence[0] and len(marker[1]) >= len(fence) and not marker[2].strip():
                fence = None
            continue
        if marker and not (marker[1][0] == "`" and "`" in marker[2]):
            if not pending:
                start = index
            pending.append(line)
            fence = marker[1]
            continue
        heading = HEADING.match(stripped.lstrip("\ufeff") if index == 0 else stripped) if markdown else None
        if heading:
            flush()
            level = len(heading[1])
            headings = [(depth, label) for depth, label in headings if depth < level]
            headings.append((level, heading[2]))
        elif not stripped.strip():
            flush()
        else:
            if not pending:
                start = index
            pending.append(line)
    flush()
    return chunks


def source_paths(supplied):
    candidates = supplied if supplied is not None else sorted((ROOT / "lessons").glob("*/课程原稿.md"))
    paths = []
    seen = set()
    for candidate in candidates:
        path = Path(candidate).expanduser().resolve(strict=True)
        if not path.is_file():
            raise ValueError("材料必须是文件：" + str(path))
        if path.suffix.lower() not in {".md", ".txt"}:
            raise ValueError("仅支持 UTF-8 的 .md 或 .txt 文件：" + str(path))
        if path not in seen:
            seen.add(path)
            paths.append(path)
    if not paths:
        raise ValueError("没有找到课程原稿，请用 --source 指定材料。")
    return paths


def build_index(db, sources):
    paths = source_paths(sources)
    if db.exists() and any(db.samefile(path) for path in paths):
        raise ValueError("索引文件和输入材料指向同一文件，原文件未修改。")
    chunks = []
    for path in paths:
        try:
            chunks.extend(read_chunks(path))
        except UnicodeDecodeError as error:
            raise ValueError("材料不是有效的 UTF-8 文件：" + str(path)) from error
    if not chunks:
        raise ValueError("材料中没有可检索的正文，原索引未修改。")
    db.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(db)
    try:
        connection.execute("BEGIN IMMEDIATE")
        application_id = connection.execute("PRAGMA application_id").fetchone()[0]
        if application_id != INDEX_APPLICATION_ID:
            if application_id or connection.execute("SELECT 1 FROM sqlite_schema LIMIT 1").fetchone():
                raise ValueError("指定文件已有其他数据库内容，请为知识库使用新的索引路径。")
            connection.execute(f"PRAGMA application_id = {INDEX_APPLICATION_ID}")
        connection.execute("""CREATE VIRTUAL TABLE IF NOT EXISTS chunks USING fts5(
            content_terms, title_terms, source UNINDEXED, section UNINDEXED,
            start_line UNINDEXED, end_line UNINDEXED, text UNINDEXED
        )""")
        connection.execute("DELETE FROM chunks")
        connection.executemany("INSERT INTO chunks VALUES (?, ?, ?, ?, ?, ?, ?)", [
            (" ".join(terms(chunk.text)), " ".join(terms(chunk.section)), chunk.source,
             chunk.section, chunk.start_line, chunk.end_line, chunk.text)
            for chunk in chunks
        ])
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
    finally:
        connection.close()
    print("已构建知识库：{} 个文件，{} 段原文。".format(len(paths), len(chunks)))
    print("索引：" + str(db))


def search_index(db, query, top):
    tokens = list(dict.fromkeys(terms(query, query=True)))
    if not tokens:
        raise ValueError("请输入包含汉字、字母或数字的问题。")
    if not db.is_file():
        raise ValueError("尚未建立知识库，请先运行 python3 -m knowledge_base build。")
    expression = " OR ".join('"' + token.replace('"', '""') + '"' for token in tokens)
    connection = sqlite3.connect(db.resolve().as_uri() + "?mode=ro", uri=True)
    try:
        if connection.execute("PRAGMA application_id").fetchone()[0] != INDEX_APPLICATION_ID:
            raise ValueError("指定文件不是 Knowly 索引，请选择正确路径或运行 build 建立索引。")
        rows = connection.execute("""SELECT source, section, start_line, end_line, text
            FROM chunks WHERE chunks MATCH ?
            ORDER BY bm25(chunks, 1.0, 0.35), source, start_line, end_line, rowid LIMIT ?""",
                                  (expression, top)).fetchall()
    finally:
        connection.close()
    if not rows:
        print("未找到相关原文。")
    for number, (source, section, start, end, text) in enumerate(rows, 1):
        print("[{}] {}:{}-{}".format(number, source, start, end))
        print("章节：" + section)
        print("原文：")
        sys.stdout.write(text)
        if not text.endswith(("\n", "\r")):
            print()
        print()


def positive_integer(value):
    try:
        number = int(value)
    except ValueError:
        raise argparse.ArgumentTypeError("条数必须是正整数。")
    if number <= 0:
        raise argparse.ArgumentTypeError("条数必须是正整数。")
    if number > 2 ** 63 - 1:
        raise argparse.ArgumentTypeError("条数不能超过 9223372036854775807。")
    return number


class Parser(argparse.ArgumentParser):
    def error(self, message):
        self.print_usage(sys.stderr)
        self.exit(2, "错误：" + message + "\n")


def main():
    parser = Parser(description="从本地材料查找带出处的原文，无需联网。")
    parser.add_argument("--db", type=Path, default=ROOT / ".knowly" / "index.sqlite3", help="索引文件路径")
    commands = parser.add_subparsers(dest="command", required=True)
    build = commands.add_parser("build", help="建立或重建知识库")
    build.add_argument("--source", action="append", metavar="FILE", help="指定 .md/.txt 材料，可重复；省略时读取课程原稿")
    search = commands.add_parser("search", help="查找相关原文")
    search.add_argument("query", help="要查找的问题")
    search.add_argument("--top", type=positive_integer, default=3, metavar="N", help="最多返回几段原文，默认 3")
    args = parser.parse_args()
    try:
        if args.command == "build":
            build_index(args.db.expanduser().resolve(), args.source)
        else:
            search_index(args.db.expanduser().resolve(), args.query, args.top)
    except (OSError, ValueError, sqlite3.Error) as error:
        if isinstance(error, sqlite3.Error):
            if "no such module: fts5" in str(error).lower():
                message = "当前 Python 的 SQLite 不支持 FTS5，请使用支持 FTS5 的 Python。"
            else:
                message = "索引无法读取或写入，请检查路径、权限及 SQLite FTS5 支持，必要时重新 build。" + str(error)
        else:
            message = str(error)
        print("错误：" + message, file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
