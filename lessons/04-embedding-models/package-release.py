"""从已确认的成片、各平台发布素材与三张审阅图重建第 4 课发布包。"""

from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


course = Path(__file__).resolve().parent
dist = course.parents[1] / "dist"
archive = dist / "知识库实战学习-第04课-七平台发布包.zip"
movie = dist / "Knowly-第04课-Embedding模型-完整审片-v1.mp4"
platform_files = {
    "01-抖音": ["标题.txt", "整段描述.txt", "封面.jpg", "横版封面-4比3.jpg"],
    "02-小红书": ["标题.txt", "笔记正文.txt", "封面.jpg"],
    "03-微信视频号": ["短标题.txt", "视频描述.txt", "封面.jpg"],
    "04-快手": ["标题.txt", "整段描述.txt", "封面.jpg"],
    "05-B站": ["标题.txt", "投稿简介.txt", "投稿标签.txt", "封面.jpg"],
    "06-YouTube": ["标题.txt", "视频说明.txt", "封面.jpg"],
    "07-TikTok": ["标题.txt", "整段描述.txt", "封面.jpg"],
}


def entries():
    yield "Knowly-第04课-Embedding模型-刘飞配音版.mp4", movie
    for platform, names in platform_files.items():
        for name in names:
            path = Path("发布素材", platform, name)
            yield path.as_posix(), course / path
    yield "发布素材/发布清单.md", course / "发布素材/发布清单.md"
    for name in ["七平台封面联系表-本地审阅.jpg", "视频号-主页卡片-本地模拟.jpg", "视频号-分享卡片-本地模拟.jpg"]:
        yield f"审阅参考/{name}", course / "封面设计" / name


def main():
    sources = dict(entries())
    with NamedTemporaryFile(dir=dist, suffix=".zip", delete=False) as temp:
        draft = Path(temp.name)
    try:
        with ZipFile(draft, "w") as package:
            for name, source in sources.items():
                info = ZipInfo(name)  # 固定 ZIP 时间与权限，便于定稿复验。
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                package.writestr(info, source.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=6)
        with ZipFile(draft) as package:
            if package.namelist() != list(sources):
                raise ValueError("压缩包文件列表不一致")
            for name, source in sources.items():
                if package.read(name) != source.read_bytes():
                    raise ValueError(f"压缩包与定稿源文件不一致：{name}")
        draft.chmod(0o644)
        draft.replace(archive)
        print(f"已打包并核对 {len(sources)} 个文件：{archive}")
    finally:
        draft.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
