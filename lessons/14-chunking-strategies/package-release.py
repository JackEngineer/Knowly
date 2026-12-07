"""用第十四课通过的刘飞 2.0 配乐成片、中文字幕和七平台素材重建正式发布包。"""

import argparse
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

COURSE = Path(__file__).resolve().parent
ROOT = COURSE.parents[1]
DIST = ROOT / "dist"
sys.path.insert(0, str(ROOT / ".agents/skills/knowly-video-production/scripts"))
from release_materials import material_paths

TITLE = "Knowly-第14课-Chunking策略-刘飞2.0配乐版"
ARCHIVE = "知识库实战学习-第14课-七平台发布包.zip"
GUIDE = "发布素材/发布清单.md"
PREVIEWS = {
    "总览": "七平台封面联系表-本地审阅.jpg",
    "主页": "视频号-主页卡片-本地模拟.jpg",
    "分享": "视频号-分享卡片-本地模拟.jpg",
}


def approved_bytes(source, expected):
    data = source.read_bytes()
    if sha256(data).hexdigest() != expected:
        raise ValueError(f"文件与定稿不一致：{source.name}")
    return data


def release_files():
    files = {
        TITLE + ".mp4": approved_bytes(
            DIST / "Knowly-第14课-刘飞2.0-紧凑版审片.mp4",
            "9f79bd586039e2a26a5c5e3acf9cff92d393d5d31509a671d63bc170cca65277"),
        TITLE + ".srt": approved_bytes(
            COURSE / "中文字幕-刘飞2.0紧凑版.srt",
            "091d78df6f5e9cab8a7d2e5ce75a4cfc03758cb6aafbad6f2ae6e34e89101801"),
    }
    materials = approved_bytes(
        DIST / "知识库实战学习-第14课-七平台发布素材.zip",
        "112b4a36f636c3222dce211cc6e00a6c521e4fcf5b7112dc764a18473a40337a")
    with ZipFile(BytesIO(materials)) as approved:
        names = material_paths()
        if tuple(approved.namelist()) != names:
            raise ValueError("已审素材包的文件清单不符")
        for name in names:
            data = approved.read(name)
            if data != (COURSE / name).read_bytes():
                raise ValueError(f"课程目录与已审素材不一致：{name}")
            files[name] = data

    public, separator, _ = (COURSE / GUIDE).read_text(encoding="utf-8").partition("\n## 工程归档\n")
    if not separator:
        raise ValueError("发布清单缺少工程归档分节")
    targets = {"成片": TITLE + ".mp4", "字幕": TITLE + ".srt"}
    for label, filename in PREVIEWS.items():
        targets[label] = f"审阅参考/{filename}"
        files[targets[label]] = (COURSE / "封面设计" / filename).read_bytes()
    links = "\n".join(f"[{label}]: ../{target}" for label, target in targets.items())
    files[GUIDE] = f"{public.rstrip()}\n\n{links}\n".encode("utf-8")
    return files


def build(directory):
    files = release_files()
    destination = directory / ARCHIVE
    with NamedTemporaryFile(dir=directory, suffix=".zip", delete=False) as temp:
        draft = Path(temp.name)
    try:
        with ZipFile(draft, "w") as package:
            for name, data in files.items():
                entry = ZipInfo(name)
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                package.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=6)
        with ZipFile(draft) as package:
            if package.namelist() != list(files):
                raise ValueError("正式包的文件清单不符")
            for name, data in files.items():
                if package.read(name) != data:
                    raise ValueError(f"正式包回读与原件不一致：{name}")
        draft.chmod(0o644)
        draft.replace(destination)
    finally:
        draft.unlink(missing_ok=True)
    print(f"{destination}\n{len(files)} 个文件，SHA-256 {sha256(destination.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=DIST, help="存放正式 ZIP 的现有目录")
    build(parser.parse_args().output_dir.resolve())
