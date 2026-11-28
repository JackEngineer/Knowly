# 第 01 课 Remotion 动画

第一课已定稿，发布使用这份 1080×1920、24 fps 的成片。[打开最终版 MP4](../../../dist/Knowly-第01课-文字如何变成向量-Remotion完整版.mp4)

重新执行 `npm run render:full` 会在 `dist/` 生成文件名以 `-重渲染.mp4` 结尾的新导出。工程提供两个可独立预览和渲染的合成。

| 合成 | 内容 | 命令 |
| --- | --- | --- |
| EmbeddingLesson | 《文字如何变成向量》全片，十段动画、原始旁白和逐句字幕 | npm run render:full |
| RankingChange | 303 至 319 秒的排名对比样片 | npm run render |

本地需要 Node.js、Python 3 和 FFmpeg。在本目录执行：

```sh
npm ci
npm run studio
```

Studio 中选择合成，点击播放或拖动时间线。以下命令使用本机已安装的 Chrome 导出全片：

```sh
npm run render:full -- --browser-executable="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
```

视频均为 1080×1920、24 fps，输出到仓库根目录的 dist/。预览和渲染命令会从相邻的 openmotion/ 工程准备所需素材。全片时间线保留旁白的停顿，十个镜头共用同一条原声音轨。

改动画时，第一镜的旁白引导在 src/GuidedDefinition.jsx，第二至第五镜从 src/ConceptScenes.jsx 进入。第六至第八镜在 src/GuidedExperiment.jsx，第九和第十镜在 src/ExperimentScenes.jsx。src/FullLesson.jsx 管理镜头衔接和逐句字幕。更新源工程配音、字幕或分镜图后执行 npm run prepare:full，再检查对应段落。

从仓库根目录运行以下命令，可将定稿和七个平台的发布文案、封面打成一个压缩包。

```sh
python3 - <<'PY'
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

lesson = Path("lessons/01-embedding")
video = Path("dist/Knowly-第01课-文字如何变成向量-Remotion完整版.mp4")
bundle = Path("dist/知识库实战学习-第01课-七平台发布包.zip")
with TemporaryDirectory(dir=bundle.parent) as tmp:
    draft = Path(tmp) / bundle.name
    with ZipFile(draft, "w", ZIP_DEFLATED) as archive:
        archive.write(video, video.name)
        for file in sorted((lesson / "发布素材").rglob("*")):
            name = file.relative_to(lesson)
            if file.is_file() and not any(part.startswith(".") for part in name.parts):
                archive.write(file, name)
    draft.replace(bundle)
PY
```
