#!/usr/bin/env python3
"""Knowly 仓库结构与工程规范可执行检查（替代文档中的可机检约束）。"""
from __future__ import annotations

import argparse
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]

REGISTER_ROOT_RE = re.compile(r"\bregisterRoot\s*\(")
INLINE_LINK_RE = re.compile(r"\[[^\]]+\]\(([^)\s]+)\)")
REF_LINK_RE = re.compile(r"^\[([^\]]+)\]:\s*(\S+)", re.MULTILINE)

# 已知存在服务端对齐错位、已在 prepare-sample.py 绑定 SHA-256 校准的历史样片条目
SNOWMAN_ALLOWLIST = frozenset({
    "video/episodes/15-vector-databases/sample-voice/word-timings.jsonl",
})
# CI sparse-checkout 未检出大型源码/历史课实验/视频组件目录
CI_SPARSE_SKIP_PREFIXES = ("WeKnora", "dist", "deploy", "knowledge_base", "video/episodes")


def _is_in_ci_sparse_checkout(repo_rel: str) -> bool:
    """判断路径是否位于 CI sparse-checkout 检出集合之内。"""
    if any(repo_rel == p or repo_rel.startswith(p + "/") for p in CI_SPARSE_SKIP_PREFIXES):
        return False
    if repo_rel.startswith("lessons/"):
        return repo_rel == "lessons/01-embedding/web/AGENTS.md" or bool(
            re.fullmatch(r"lessons/[^/]+/发布素材/[^/]+/[^/]+\.(txt|jpg)", repo_rel)
        )
    return True


def _is_entry_filename(name: str) -> bool:
    return name in ("entry.jsx", "entry.js") or name.endswith(("-entry.jsx", "-entry.js"))


def check_register_root(root: Path) -> list[str]:
    """确保共享组件和非入口文件中不调用 registerRoot()。"""
    errors: list[str] = []
    video_dir = root / "video"
    if not video_dir.is_dir():
        return errors

    src_dir = video_dir / "src"
    if src_dir.is_dir():
        for path in sorted(src_dir.rglob("*")):
            if not path.is_file() or path.suffix not in (".js", ".jsx", ".ts", ".tsx", ".mjs"):
                continue
            rel = path.relative_to(root).as_posix()
            if rel == "video/src/index.jsx":
                continue
            if REGISTER_ROOT_RE.search(path.read_text(encoding="utf-8", errors="ignore")):
                errors.append(f"{rel}：共享源码中仅允许在 video/src/index.jsx 调用 registerRoot")

    episodes_dir = video_dir / "episodes"
    if episodes_dir.is_dir():
        for path in sorted(episodes_dir.rglob("*")):
            if not path.is_file() or path.suffix not in (".js", ".jsx", ".ts", ".tsx"):
                continue
            if _is_entry_filename(path.name):
                continue
            rel = path.relative_to(root).as_posix()
            if REGISTER_ROOT_RE.search(path.read_text(encoding="utf-8", errors="ignore")):
                errors.append(f"{rel}：非 *entry.jsx 组件文件不得调用 registerRoot")
    return errors


def check_js_syntax(root: Path) -> list[str]:
    """使用 node --check 校验渲染/工具脚本语法（不执行脚本）。"""
    errors: list[str] = []
    node = shutil.which("node")
    if not node:
        return errors
    targets = [
        *sorted((root / "video/lesson").glob("*.mjs")),
        *sorted((root / "video/episodes").glob("*/*.mjs")),
    ]
    for path in targets:
        if not path.is_file():
            continue
        res = subprocess.run([node, "--check", str(path)], capture_output=True, text=True)
        if res.returncode != 0:
            rel = path.relative_to(root).as_posix()
            detail = (res.stderr or res.stdout).strip().splitlines()[:1]
            errors.append(f"{rel}：node --check 失败（{detail[0] if detail else res.returncode}）")
    return errors


def _core_doc_files(root: Path) -> list[Path]:
    candidates = [
        root / "AGENTS.md",
        root / "README.md",
        *sorted((root / "docs").glob("*.md")),
        *sorted((root / ".agents/skills").glob("*/SKILL.md")),
        root / "lessons/01-embedding/web/AGENTS.md",
        root / "video/README.md",
        root / "video/lesson/README.md",
    ]
    return [p for p in candidates if p.is_file()]


def check_markdown_links(root: Path, ci_sparse: bool = False) -> list[str]:
    """检查核心文档与技能中的本地 Markdown 相对链接是否存在死链。"""
    errors: list[str] = []
    resolved_root = root.resolve()
    for doc in _core_doc_files(root):
        text = doc.read_text(encoding="utf-8")
        # 去除代码块内示例链接，避免误报占位路径
        stripped_text = re.sub(r"```.*?```", "", text, flags=re.DOTALL)
        ref_defs = dict(REF_LINK_RE.findall(stripped_text))
        targets = INLINE_LINK_RE.findall(stripped_text) + list(ref_defs.values())
        doc_rel = doc.relative_to(root).as_posix()
        for raw in targets:
            if raw.startswith(("http://", "https://", "mailto:", "#")):
                continue
            rel_part = unquote(raw.split("#", 1)[0]).strip("<>")
            if not rel_part:
                continue
            resolved = (doc.parent / rel_part).resolve()
            try:
                repo_rel = resolved.relative_to(resolved_root).as_posix()
            except ValueError:
                errors.append(f"{doc_rel}：链接越出仓库根目录 {raw}")
                continue
            if ci_sparse and not _is_in_ci_sparse_checkout(repo_rel):
                continue
            if not resolved.exists():
                errors.append(f"{doc_rel}：本地链接目标不存在 -> {raw}")
    return errors


def check_ds_store(root: Path) -> list[str]:
    """检查发布素材目录中不含 .DS_Store。"""
    errors: list[str] = []
    lessons_dir = root / "lessons"
    if not lessons_dir.is_dir():
        return errors
    for release_dir in sorted(lessons_dir.glob("*/发布素材")):
        for item in sorted(release_dir.rglob(".DS_Store")):
            errors.append(f"{item.relative_to(root).as_posix()}：不得留存 .DS_Store")
    return errors


def check_voice_timings(root: Path) -> list[str]:
    """检查 Seed Audio 1.5 时标文件不含 ☃ 异常对齐占位符。"""
    errors: list[str] = []
    episodes_dir = root / "video/episodes"
    if not episodes_dir.is_dir():
        return errors
    for pattern in ("word-timings.jsonl", "subtitles.jsonl"):
        for path in sorted(episodes_dir.rglob(pattern)):
            rel = path.relative_to(root).as_posix()
            if rel in SNOWMAN_ALLOWLIST:
                continue
            if "☃" in path.read_text(encoding="utf-8", errors="ignore"):
                errors.append(f"{rel}：检测到异常占位符 ☃，请将文本直角引号改为中文双引号并校准时标")
    return errors


def run_all_checks(root: Path, ci_sparse: bool = False) -> list[str]:
    """执行全部仓库规则检查，返回可读错误列表。"""
    errors: list[str] = []
    errors.extend(check_register_root(root))
    if not ci_sparse:
        errors.extend(check_js_syntax(root))
        errors.extend(check_voice_timings(root))
    errors.extend(check_markdown_links(root, ci_sparse=ci_sparse))
    errors.extend(check_ds_store(root))
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--ci-sparse", action="store_true", help="适应 GitHub Actions sparse-checkout 环境")
    args = parser.parse_args()
    errors = run_all_checks(args.root.resolve(), ci_sparse=args.ci_sparse)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print("lint_repo_rules: 全部仓库规则检查通过")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
