"""从第九课的定稿原片与各平台素材重建发布包。"""

import argparse
from hashlib import sha256
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


COURSE = Path(__file__).resolve().parent
DIST = COURSE.parents[1] / "dist"
ARCHIVE = DIST / "知识库实战学习-第09课-七平台发布包.zip"
MOVIE = DIST / "Knowly-第09课-PDF与Word解析-完整审片-v1.mp4"
MOVIE_SHA256 = "36e816933ee27fd76f5ab0a66d476f012da0a8fdc99423464b7207077c6ce1a3"
PLATFORMS = {
    "01-抖音": ("标题.txt", "整段描述.txt", "封面.jpg", "横版封面-4比3.jpg"),
    "02-小红书": ("标题.txt", "笔记正文.txt", "封面.jpg"),
    "03-微信视频号": ("短标题.txt", "视频描述.txt", "封面.jpg"),
    "04-快手": ("标题.txt", "整段描述.txt", "封面.jpg"),
    "05-B站": ("标题.txt", "投稿简介.txt", "投稿标签.txt", "封面.jpg"),
    "06-YouTube": ("标题.txt", "视频说明.txt", "封面.jpg"),
    "07-TikTok": ("标题.txt", "整段描述.txt", "封面.jpg"),
}
REVIEW_IMAGES = (
    "七平台封面联系表-本地审阅.jpg",
    "视频号-主页卡片-本地模拟.jpg",
    "视频号-分享卡片-本地模拟.jpg",
)


def entries():
    yield "Knowly-第09课-PDF与Word解析-刘飞配音版.mp4", MOVIE
    for platform, names in PLATFORMS.items():
        for name in names:
            relative = Path("发布素材", platform, name)
            yield relative.as_posix(), COURSE / relative
    yield "发布素材/发布清单.md", COURSE / "发布素材/发布清单.md"
    for name in REVIEW_IMAGES:
        yield f"审阅参考/{name}", COURSE / "封面设计" / name


def build(destination):
    if destination.suffix.lower() != ".zip":
        raise ValueError("输出文件须使用 .zip 扩展名")
    sources = dict(entries())
    with NamedTemporaryFile(dir=destination.parent, suffix=".zip", delete=False) as temp:
        draft = Path(temp.name)
    try:
        with ZipFile(draft, "w") as package:
            for name, source in sources.items():
                data = source.read_bytes()
                if source == MOVIE and sha256(data).hexdigest() != MOVIE_SHA256:
                    raise ValueError(f"成片校验值与通过定稿不一致：{MOVIE.name}")
                info = ZipInfo(name)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                package.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=6)
        with ZipFile(draft) as package:
            if package.namelist() != list(sources):
                raise ValueError("包内文件清单不一致")
            if damaged := package.testzip():
                raise ValueError(f"ZIP 校验失败：{damaged}")
            for name, source in sources.items():
                if package.read(name) != source.read_bytes():
                    raise ValueError(f"包内文件与定稿源文件不一致：{name}")
        draft.chmod(0o644)
        draft.replace(destination)
        print(f"已打包并逐项核对 {len(sources)} 个文件：{destination}")
    finally:
        draft.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", nargs="?", type=Path, default=ARCHIVE)
    build(parser.parse_args().output.resolve())
