# 知识库实战学习 · 视频工程

全系列用一个 Remotion Studio 制作。每课在 `episodes/` 下编写镜头，在[系列入口](src/index.jsx)注册合成，共用这里的依赖、预览和渲染命令。

## 开始制作

本机需要 Node.js、Python 3 和 FFmpeg。在仓库根目录执行下面的命令。首次使用或锁文件更新后安装一次依赖，以后预览各课只需第二条命令。

```sh
npm --prefix video ci
npm --prefix video run studio
```

在 Studio 左侧按课选择全片或样片。导出时指定合成 ID 和文件名，相对输出路径从 `video/` 算起。例如，在仓库顶层的 `dist/` 生成一份第一课样片：

```sh
npm --prefix video run render:composition -- RankingChange ../dist/第一课-排名样片.mp4
```

## 添加下一课

1. 在 `episodes/<课程目录>/` 放镜头、素材和 `compositions.jsx`，沿用 `lessons/` 中的课号和目录名。参考[第一课的合成](episodes/01-embedding/compositions.jsx)，给新课建一个 Studio 文件夹，为每个合成取唯一的 ID。
2. 在[系列入口](src/index.jsx)导入新课的合成组件，和已有课程并列放置。只在这个入口调用 `registerRoot`。旁白字幕可以复用[逐帧字幕组件](src/components/NarrationCaption.jsx)，传入包含 `start`、`end`（秒）和 `text` 的字幕列表。
3. 镜头可以直接导入本课 `assets/` 中的图片和音频。需要裁图、截取配音或生成时间线时，在课目录中加 `prepare.py`。Studio 和导出命令会先运行各课的准备脚本。派生素材写入 `video/public/<课程目录>/`，在镜头里用 `staticFile` 引用。
4. 在同一个 Studio 中预览。确认旁白与分镜同步后，用新课的合成 ID 和独立文件名导出。

## 第一课《文字如何变成向量》

[定稿 MP4](../dist/Knowly-第01课-文字如何变成向量-Remotion完整版.mp4) 为 1080×1920、24 fps。[课程资料](../lessons/01-embedding/)包含原稿、口播、字幕和检索实验。

| 合成 ID | 内容 | 从仓库根目录导出 |
| --- | --- | --- |
| `EmbeddingLesson` | 十个镜头的全片 | `npm --prefix video run render:full` |
| `RankingChange` | 303 至 319 秒的排名对比样片 | `npm --prefix video run render` |

全片渲染到 `dist/` 下以 `-重渲染.mp4` 结尾的新文件。使用本机 Chrome 时可以传入浏览器路径：

```sh
npm --prefix video run render:full -- --browser-executable="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
```

[镜头源码](episodes/01-embedding/scenes/)中的 `FullLesson.jsx` 管理镜头衔接。开场旁白引导在 `GuidedDefinition.jsx`，第二至第五镜在 `ConceptScenes.jsx`，第六至第八镜在 `GuidedExperiment.jsx`，最后两镜在 `ExperimentScenes.jsx`。配音、分镜原图和字幕时间线取自[第一课 OpenMotion 源文件](episodes/01-embedding/openmotion/)。更新这些源文件后，可以单独运行 `npm --prefix video run prepare:assets -- 01-embedding` 核对素材。

## 第一课发布包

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

## 第三课《余弦相似度》

[完整审片 MP4](../dist/Knowly-第03课-余弦相似度-完整审片-v1.mp4) 包含 15 镜、婷婷普通话旁白和画面字幕。02:53 算出 B 的余弦相似度，04:29 起对照两次检索的排名，05:06 起是片尾练习。全片合成 ID 为 `CosineLesson`。[全片中文字幕](../lessons/03-cosine-similarity/中文字幕.srt) · [配音与镜头时间线](episodes/03-cosine-similarity/assets/full-timeline.json)

[第 07–09 镜带声样片](../dist/Knowly-第03课-余弦相似度-第07至09镜带声样片.mp4) 使用 macOS 普通话女声「婷婷」审阅计算节奏。第 09 镜从 00:35 开始，00:56 揭晓 B 的得分。Studio 合成 ID 为 `CosineCalculationSample`。[逐帧时间线](episodes/03-cosine-similarity/assets/sample-cues.json) · [独立中文字幕](episodes/03-cosine-similarity/assets/sample.srt) · [分镜表](../lessons/03-cosine-similarity/分镜/分镜表.md)

### 动画工作室版

[看效果节选](../dist/Knowly-第03课-动画工作室版-效果节选.mp4) · [看完整第二版](../dist/Knowly-第03课-余弦相似度-动画工作室版-v2.mp4)

在 Studio 中选择 `CosineAtlasLesson`。这一版与第一版共用配音和字幕时间线，可以直接对照同一时间点。

- **00:12** 抽屉拉开，三张索引签依次升起。要调整木纹、灯光、相机或运动曲线，打开 [Blender 场景](episodes/03-cosine-similarity/edition2/archive/index-drawer.blend)。
- **02:19** 两支箭头沿原方向缩到单位圆，**02:53** 点积和长度乘积移入分式，揭晓 0.6。[Manim 绘图源文件](episodes/03-cosine-similarity/edition2/geometry_lab.py)
- **04:36** 同一张 B 资料签从第三格移入第二格，随后翻到新版原文。两段 GSAP 动画按配音帧定位。[排名与原文动画](episodes/03-cosine-similarity/edition2/RankLab.jsx)

黑色网格审片在标题区和字幕区使用炭黑底和灰色细网格。Studio 合成 ID 为 `CosineGridLesson`，可按相同时间点与绿色版比较。[35 秒带声节选](../dist/Knowly-第03课-黑色网格版-效果节选.mp4) · [完整审片](../dist/Knowly-第03课-余弦相似度-黑色网格审片-v3.mp4)

**第三课背景已定稿**，以 Studio 合成 `CosineBaseLesson` 为准。原课件的纸色与图文保留在前景，低对比度的黑色网格铺在最底层，每 5.5 秒向同一个消失点移进一格。纸面完全遮住下方网格，黑色留白处可见运动。

v4 和对应节选使用婷婷配音。[35 秒带声节选](../dist/Knowly-第03课-底层空间-效果节选.mp4) · [v4 完整审片](../dist/Knowly-第03课-余弦相似度-底层空间审片-v4.mp4)

**第三课成片定稿，4 分 27 秒。** 底层空间背景配刘飞 2.0 男声，Studio 合成为 `CosineLiufeiLesson`。配音通过火山方舟 `ve arkcli +gen` 合成，模型为 `doubao-seed-tts-2.0`，音色为 `zh_male_liufei_uranus_bigtts`。全片 15 镜分 17 段录制，第 09、15 镜在需要观众读数和思考的地方分段。[定稿 MP4](../dist/Knowly-第03课-余弦相似度-刘飞配音版.mp4) · [独立配音](episodes/03-cosine-similarity/assets/lesson-liufei.m4a) · [中文字幕](../lessons/03-cosine-similarity/中文字幕.srt) · [七平台发布清单](../lessons/03-cosine-similarity/发布素材/发布清单.md)

从仓库根目录运行 `node video/episodes/03-cosine-similarity/render-liufei.mjs` 可用已归档的画面、配音和帧映射重新导出带章节的 MP4。审片时可跳到 **02:25.917**，画面在刘飞读到“零”时揭晓 0.6，随后留约两秒看分式。
