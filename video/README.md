# 知识库实战学习 · 视频工程

全系列用一个 Remotion Studio 制作。每课在 `episodes/` 下编写镜头，在[系列入口](src/index.jsx)注册合成，共用这里的依赖、预览和渲染命令。

## 开始制作

本机需要 Node.js、Python 3 和 FFmpeg。清理后，共享 Studio 入口依赖已移出的历史素材；预览前请先按[清理后的重导](#清理后的重导)建立隔离副本，再在副本根目录执行下面的命令。首次使用或锁文件更新后安装一次依赖，以后预览各课只需第二条命令。

```sh
npm --prefix video ci
npm --prefix video run studio
```

在 Studio 左侧按课选择全片或样片。导出时指定合成 ID 和文件名，相对输出路径从 `video/` 算起。例如，在仓库顶层的 `dist/` 生成一份第一课样片：

```sh
npm --prefix video run render:composition -- RankingChange ../dist/第一课-排名样片.mp4
```

## 清理后的重导

第八课有[独立的重导入口](#第八课知识数据来源定稿)。在当前 Git 工作区可以直接预览这课或导出到新文件。

每课在 `dist/` 只保留通过的最终成片，独立样片和第三课 v4 画面母版已从当前工作区移除。第三至第七课的共享 Studio 入口及部分正式导出脚本仍引用这些文件，直接在当前工作区预览或重导会缺文件。需要重导时，从清理前的提交 `fee5256` 建隔离副本；该提交包含所需样片、第三课 v4 母版和当时的工程文件。先在当前仓库根目录运行：

```sh
workdir=$(mktemp -d "${TMPDIR:-/tmp}/knowly-render.XXXXXXXX")
git archive fee5256 | tar -x -C "$workdir"
ln -s "$PWD/video/node_modules" "$workdir/video/node_modules"
cd "$workdir"
```

以上复用当前工作区已安装的 `video/node_modules`；如果尚未安装，跳过软链接并在隔离副本运行 `npm --prefix video ci`。第六、七课还需要 FFmpeg 和 Python 的 PyAV。然后在隔离副本执行下文相应命令，并将重导结果写到独立路径；第三课的重导脚本会覆盖隔离副本内的定稿，不能在原工作区直接运行。完成后可删除隔离副本。此方法恢复的是 `fee5256` 时的工程，不包含其后的源码变动。

## 添加下一课

新课使用资料卡、原文对照或按旁白揭晓时，可从确认口播直接[生成镜头设计、分镜、带声样片和全片](lesson/README.md)。此入口只读取本课素材，并复用已核验的镜头。需要自定义动画时，按下列步骤添加合成。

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

**定稿为刘飞 2.0 配音版，4 分 27 秒。** Studio 合成为 `CosineLiufeiLesson`。第 07–09 镜保留已确认的 69 秒计算节奏，02:25.917 在“零”字起音时揭晓 0.6。[定稿 MP4](../dist/Knowly-第03课-余弦相似度-刘飞配音版.mp4) · [独立配音](episodes/03-cosine-similarity/assets/lesson-liufei.m4a) · [中文字幕](../lessons/03-cosine-similarity/中文字幕.srt) · [七平台发布清单](../lessons/03-cosine-similarity/发布素材/发布清单.md)

### 后期修改与重导

- **重导成片。** 从仓库根目录运行 `node video/episodes/03-cosine-similarity/render-liufei.mjs`。脚本读取底层空间 v4 画面母版、刘飞音轨及[配音帧映射](episodes/03-cosine-similarity/assets/lesson-liufei-timing.json)，输出带 15 个章节的 MP4 到原定稿路径。试导请使用隔离副本。
- **修改画面。** 在 Studio 打开 `CosineBaseLesson`。纸色课件下方是一张缓慢收拢的黑色网格。开场抽屉可回到 [Blender 场景](episodes/03-cosine-similarity/edition2/archive/index-drawer.blend) 修改，单位圆与分式可用 [Manim 源码](episodes/03-cosine-similarity/edition2/geometry_lab.py) 重绘，实验排名与原文高亮在[排名动画](episodes/03-cosine-similarity/edition2/RankLab.jsx)中调整。
- **核对计算节奏。** 第 07–09 镜带声样片曾作为已确认的停顿基准；现可在定稿中核对，独立样片可从 `fee5256` 的隔离副本恢复。对应 Studio 合成为 `CosineCalculationSample`。[样片逐帧时间线](episodes/03-cosine-similarity/assets/sample-cues.json) · [样片字幕](episodes/03-cosine-similarity/assets/sample.srt) · [分镜表](../lessons/03-cosine-similarity/分镜/分镜表.md)
- **重配旁白。** 本课用火山方舟 `ve arkcli +gen` 分 17 段合成，模型为 `doubao-seed-tts-2.0`，音色为 `zh_male_liufei_uranus_bigtts`。如有改词，以新音轨重新校对 114 条字幕及画面落点。

### 定稿消融记录

候选共 8 个导出文件，分为 3 个旧版全片（v1、v2、v3）和 5 个视觉效果节选。移除前的版本为 `d892700`，可用该版本查看归档中的旧文件名及内容。

- 在四份隔离副本中分别保留全部文件、仅移除旧全片、仅移除节选、同时移除两组。从正式入口导出的音视频流、逐包时间戳和 15 个章节均与定稿一致。联合移除后再按定稿时的方式无损封装，MP4 的 SHA-256 与定稿完全相同（`d3ddfac16409bcbc526133f4311e0850a025843cdd5c6ec88d86796327131a04`）。
- 重新生成的 8 张封面、3 张预览图和发布包的全部 28 个文件均与交付版逐字节一致。114 条字幕与口播一致，15 张分镜图和 3 张总览也可从源文件重建。
- 在隔离副本中分别抽掉 v4 母版、刘飞配音或帧映射，三次均导致定稿导出失败。当时保留这三项，并实测母版、定稿和第 07–09 镜样片三个 Studio 入口均可渲染「零点六」关键帧。

## 第四课《Embedding 模型》

**第 4 课定稿为刘飞 2.0 配音版，3 分 58.375 秒。** 原审片文件即定稿，发布包内命名为 `Knowly-第04课-Embedding模型-刘飞配音版.mp4`。全片含 16 个镜头章节和画面内中文字幕。Studio 合成为 `EmbeddingModelLesson`。[定稿 MP4](../dist/Knowly-第04课-Embedding模型-完整审片-v1.mp4) · [独立配音](episodes/04-embedding-models/assets/lesson-liufei.m4a) · [独立中文字幕](../lessons/04-embedding-models/中文字幕.srt) · [口播稿](../lessons/04-embedding-models/口播稿.txt) · [逐镜时间与分镜](../lessons/04-embedding-models/分镜/分镜表.md)

[七平台发布包](../dist/知识库实战学习-第04课-七平台发布包.zip)包含定稿、8 张封面、15 份文案、发布清单和 3 张审阅参考图。可从仓库根目录用 `python3 lessons/04-embedding-models/封面设计/render.py` 重绘封面，用 `python3 lessons/04-embedding-models/package-release.py` 重建并逐项核对压缩包。[各平台发布清单](../lessons/04-embedding-models/发布素材/发布清单.md)

全片制作时直接读取第 07–08 镜 v2。重导须先按[清理后的重导](#清理后的重导)恢复依赖。01:38.167 至 01:42.167 在题目右侧叠加无声倒计时，4、3、2、1 各占 24 帧。第 15 镜问完后留 3 秒思考。其余镜头从[逐镜录音和词级时标](episodes/04-embedding-models/assets/full-voice/)读取声音、字幕及动画提示。用下列命令另导一份审片，导出脚本也会按同一时间线生成独立字幕。

```sh
node video/episodes/04-embedding-models/render-full.mjs dist/Knowly-第04课-Embedding模型-完整重渲染.mp4
```

### 第 07–08 镜样片

第 07–08 镜带声审阅样片为 1080 × 1920、24 fps，共 24.04 秒。第 07 镜的「候选资料」用短标签指代三段原文。读完提问后，从 00:11.875 到 00:15.875 留出连续 96 帧给观众判断。第 08 镜依次揭晓 Mac 榜首 A、Mac 第二名 B 和 BGE 榜首 B，最后用金线连起两处 B。[独立字幕](episodes/04-embedding-models/assets/sample.srt) · [分镜表](../lessons/04-embedding-models/分镜/分镜表.md)

Studio 合成为 `EmbeddingModelRankingSample`。旁白用方舟 `doubao-seed-tts-2.0` 的刘飞 2.0（`zh_male_liufei_uranus_bigtts`），按镜合成并根据词级时标及波形校对。画面和内嵌字幕共用[样片时间线](episodes/04-embedding-models/assets/sample-timing.json)。v2 重导画面后沿用了首版的 AAC，两个文件的 1,129 个音频包及其时间戳逐一相同。

```sh
npm --prefix video run render:composition -- EmbeddingModelRankingSample ../dist/Knowly-第04课-Embedding模型-第07至08镜重渲染.mp4
```

### 第四课定稿消融记录

- 移除一份已被 v2 替代的第 07–08 镜首版样片，提交 `3472fe3` 保留其完整内容。定稿直接读取 v2 的画面与配音。在隔离工程移走 v2 后，正式导出在读取音频时报缺少文件。
- 分别移走、恢复首版，从正式入口重建全课。两种状态在同一路径禁用缓存后生成的 278 个运行文件逐字节一致。移走首版后核对了 5,721 帧、16 个章节、11,175 个 AAC 音频包的内容和时间戳，以及 111 条独立字幕。两次重渲染与通过版均有细微像素差异，全片平均 SSIM 分别为 0.999243 和 0.999253。针对差异最大的一帧和倒计时揭晓处，在同一路径分别移走、恢复首版重导两个 19 帧片段，两组各自的 MP4 均逐字节一致。
- 从源文件重绘的 16 张分镜、4 张总览、8 张封面和 3 张封面审阅图均逐字节一致。使用已审原片重新打包，28 项内容及整个 ZIP 均与交付版一致。定稿 MP4 的 SHA-256 为 `b660737797d877b07e628ea39f4e6dcc4e7c67d34041ab89c1d0a5a8b939a2e7`，发布包为 `a621582f785c05267a7cc4150ccdfb130b2d86bf4e99b1460b0c4c0efe3fa7d7`。

## 第五课《语义检索与关键词检索》带声样片

样片为 1080 × 1920、24 fps，使用方舟刘飞 2.0（`doubao-seed-tts-2.0`，`zh_male_liufei_uranus_bigtts`）。两道题均在最后一句念完后倒计时，4、3、2、1 各占 24 帧。倒计时期间，候选和问号持续可见。

| 镜头 | 样片时长 | 4 秒作答区间 | 字幕与名次的揭晓时刻 |
| --- | --- | --- | --- |
| 07–08 · 没网怎么办 | 32.667 秒 | 00:06.458–00:10.458 | A 第一 00:11.208，C 第二 00:18.458，B 第五 00:21.167 |
| 10–11 · 报错码 4120 | 48.083 秒 | 00:26.875–00:30.875 | 关键词 E 00:32.208，向量 D 第一 00:37.625，向量 E 第二 00:38.708 |

第一题五段候选从首帧到切镜共 10.458 秒，包含最后 4 秒。让观众边听提问边看候选，最后 4 秒用来选择。从倒计时才开始读，五段共 84 个字和数字，时间偏紧。第二题的两段原文已读过一遍，从查询码 `4120` 出现在两段原文上方到切镜共 14.833 秒，末尾 4 秒用于核对编号。这是按候选同屏时间做的读屏估计，实际观感可看定稿中对应区间。

答案落点用原音轨频谱校正方舟的词级时标，再取起音之后的首个视频帧。画面和字幕共享该帧，提前一帧仍保留问号或未揭晓的行。数字读法以本地离线语音识别辅助核对。恢复清理前的依赖后，两段均可在 Studio 预览。[分镜表](../lessons/05-semantic-vs-keyword-search/分镜/分镜表.md) · [第一段时间线](episodes/05-semantic-vs-keyword-search/assets/07-08.json) · [第二段时间线](episodes/05-semantic-vs-keyword-search/assets/10-11.json)

从仓库根目录复建分段音轨、时轴和独立 SRT，再导出两个合成。原始录音和方舟逐字时标保存在本课工程中，校正值按原始音频的 SHA-256 绑定。

```sh
node video/episodes/05-semantic-vs-keyword-search/prepare-samples.mjs video/episodes/05-semantic-vs-keyword-search/assets/source/manifest.json
npm --prefix video run render:composition -- SemanticKeywordQuizOneSample ../dist/Knowly-第05课-第07至08镜重渲染.mp4
npm --prefix video run render:composition -- SemanticKeywordQuizTwoSample ../dist/Knowly-第05课-第10至11镜重渲染.mp4
```

## 第五课《语义检索与关键词检索》定稿

主公通过的完整审片 v1 即定稿。全片 1080 × 1920、24 fps，共 14 镜、4 分 16.917 秒，内嵌中文字幕并按镜头分章。Studio 合成为 `SemanticKeywordLesson`。定稿 SHA-256 为 `fb34c23d301904217bc47dd62de801ef3c3242e74f179dab87afb7cf112a99d1`。[定稿 MP4](../dist/Knowly-第05课-语义检索与关键词检索-完整审片-v1.mp4) · [独立旁白音轨](episodes/05-semantic-vs-keyword-search/assets/lesson-liufei.m4a) · [独立中文字幕](../lessons/05-semantic-vs-keyword-search/中文字幕.srt) · [分镜表](../lessons/05-semantic-vs-keyword-search/分镜/分镜表.md)

两段样片的画面和内嵌字幕直接拷贝原 H.264 视频流。配音取自同一份样片 MP4，按 48 kHz 样本对齐后与其余十镜的刘飞 2.0 旁白合成一条 AAC 音轨。两次倒计时各占连续 96 帧，课后题另留 3 秒。[全片时间线](episodes/05-semantic-vs-keyword-search/assets/full-timing.json)

验收完整 MP4 时，两段样片的 1,938 个视频包与各自原片逐包一致，时间戳仅整体平移。每段配音各抽五处对齐检查，均无采样偏移。全片 121 条独立字幕中的 42 条样片字幕按相同帧数平移。

| 样片所在镜头 | 全片中的原样片区间 | 全片中的 4 秒作答区间 | 字幕与名次揭晓 |
| --- | --- | --- | --- |
| 07–08 · 没网怎么办 | 01:45.500–02:18.167 | 01:51.958–01:55.958 | A 01:56.708、C 02:03.958、B 第五 02:06.667 |
| 10–11 · 报错码 4120 | 02:39.083–03:27.167 | 03:05.958–03:09.958 | 关键词 E 03:11.292、向量 D 03:16.708、向量 E 03:17.792 |

从仓库根目录重建十段旁白的帧级音轨、时轴和独立 SRT，再导出一份新的审片。导出脚本按时间线渲染其余画面，将已通过的两段样片按原帧序拼入全片。[逐镜音轨与词级时标清单](episodes/05-semantic-vs-keyword-search/assets/full-voice/source/manifest.json)

```sh
node video/episodes/05-semantic-vs-keyword-search/prepare-full.mjs video/episodes/05-semantic-vs-keyword-search/assets/full-voice/source/manifest.json
node video/episodes/05-semantic-vs-keyword-search/render-full.mjs dist/Knowly-第05课-语义检索与关键词检索-完整重渲染.mp4
```

### 七平台发布包

本地审阅包共 28 个文件，含定稿、8 张平台封面、15 份文案、发布清单和 3 张审阅参考图。包内 MP4 与定稿逐字节一致。ZIP 的 SHA-256 为 `41baf582ca362651b59f40ee6b433104ff40561a5c89c3ca34f23bd478aa3e55`。[七平台发布包](../dist/知识库实战学习-第05课-七平台发布包.zip) · [发布清单](../lessons/05-semantic-vs-keyword-search/发布素材/发布清单.md)

```sh
python3 -B lessons/05-semantic-vs-keyword-search/封面设计/render.py
python3 -B lessons/05-semantic-vs-keyword-search/package-release.py
```

### 第五课定稿隔离复验

- 从提交 `4f77d13` 建隔离副本，移开 14 张静态逐镜审图和 4 张分镜总览，保留开场插画。禁用 Remotion 的打包缓存，从正式入口重建 6,166 帧全片和独立字幕。14 章、121 条 SRT、12,044 个 AAC 包及其时间戳和两段通过样片的 1,938 个视频包与定稿一致。
- 隔离全片重新编码的画面与定稿存在轻微像素差异，全片 SSIM 为 0.999608。最小值出现在第 155 帧，文字、插画和字幕位置对照一致。在同一路径移走、恢复审阅图后，第 139–172 帧的片段重导逐字节一致。第 2158–2191 帧的压缩片段有轻微波动，另对其中第 2175、2191 帧做了两态无损 PNG 导出，两帧像素均一致。帧号从 0 起算。
- 同一隔离副本用定稿、原插画和发布文案重建 8 张封面、3 张审阅参考图及发布包，整个 ZIP 与交付包逐字节一致。两段通过样片用于全片直接拼接，静态逐镜图和总览作为分镜确认资料归档。

## 第六课《Token 与上下文窗口》第 09–10 镜带声样片

[独立中文字幕](episodes/06-tokens-and-context-window/assets/sample.srt) · [两镜分镜表](../lessons/06-tokens-and-context-window/分镜/分镜表.md)

v2 的纸色课件外侧沿用第 4、5 课的黑色透视网格。网格在两镜之间连续运动，旁白直接复制自首版样片的 AAC 音轨。

两镜使用同一条 100 Token 刻度和刘飞 2.0 旁白。第 09 镜用绿色括线标出基础输入 37 到输入预算 75 之间的位置，整份输入还可增加 38。第 10 镜把三段资料全放进去，整份输入变为 82。右端的两条括线都指向 100，分别从 82 和 75 起算，可以对照实际能留给回答的 18 和原先想留的 25。

样片有 1,147 帧画面。两个答案分别在 00:28.958 和 00:43.208 随旁白起音出现。第 10 镜在 00:30.917 开始，问完后约 1.35 秒才开始算式，供观众先心算。已抽查导出视频里的两个揭晓点，前一帧均保留问号，下一帧数字与字幕一同出现。

合成名为 `TokenWindowBudgetSample`，1080 × 1920、24 fps。字幕和容量条共用[逐帧时间线](episodes/06-tokens-and-context-window/assets/sample.json)。从仓库根目录可用已保存的[配音及词级时标](episodes/06-tokens-and-context-window/assets/source/manifest.json)重建音轨、字幕和视频。

```sh
python3 video/episodes/06-tokens-and-context-window/prepare-sample.py
npm --prefix video run render:composition -- TokenWindowBudgetSample ../dist/Knowly-第06课-第09至10镜重渲染.mp4 --crf=17
```

## 第六课《Token 与上下文窗口》定稿

主公通过的完整审片 v1 即定稿，时长 5 分 39.458 秒。定稿 MP4 的 SHA-256 为 `de012a430c8f870f76a4f9f21740b49163d099d1891859ea69777cbce42f017a`。[定稿 MP4](../dist/Knowly-第06课-Token与上下文窗口-完整审片-v1.mp4) · [完整口播](../lessons/06-tokens-and-context-window/口播稿.txt) · [中文字幕 SRT](../lessons/06-tokens-and-context-window/中文字幕.srt) · [逐镜时间线](episodes/06-tokens-and-context-window/assets/full-timing.json)

全片按 18 个镜头分章。第 09–10 镜直接接入已通过的黑色网格样片 v2。其余镜头沿用同一纸色课件和黑色透视网格，用刘飞 2.0 的分镜录音定时。第 05 镜问完“知识库”占几个 Token 后留 2 秒。第 14 镜选原文时留 4 秒，第 17 镜核对两份输入时留 6 秒。

审阅时间线共 8,147 帧、192 条字幕。v2 占全片 02:13.333–03:01.125；38 在 02:42.292 随旁白出现，18 在 02:56.542 出现。第 12 镜和第 18 镜的原录音偏轻，分别提高 3.5 dB 和 7.3 dB。[校音与揭晓时标](episodes/06-tokens-and-context-window/full-cue-calibration.json)

已从完整 MP4 核对 v2 对应区间的 1,147 帧画面、2,243 个 AAC 包和 33 条字幕。解码画面与原片逐帧一致，左右声道各 2,294,000 个采样逐值一致。第 15 章在播放器内显示为「核对原文依据」，揭晓前可保持选材悬念。

Studio 合成为 `TokenWindowLesson`。从仓库根目录运行以下命令可用归档录音和词级时标重建音轨、字幕和时间线，再导出独立的审片文件。音轨准备使用 FFmpeg 和 Python 的 PyAV（本机 14.3.0），直接复制 v2 的 AAC 音频包。正式导出直接复制 v2 的 H.264 画面与内嵌字幕，并接入准备好的全课音轨。

```sh
python3 video/episodes/06-tokens-and-context-window/prepare-full.py
python3 video/episodes/06-tokens-and-context-window/render-full.py dist/Knowly-第06课-Token与上下文窗口-完整重渲染.mp4
```

### 第六课七平台发布包

本地审阅包共 28 个文件，含通过的成片、8 张平台封面、15 份发布文案、发布清单和 3 张审阅参考图。包内 MP4 与通过的完整审片逐字节一致。ZIP 的 SHA-256 为 `8cec8b16c1a088704fe8a911257c3d935b6d10bea8a9e53574f654ad0750fd95`。[七平台发布包](../dist/知识库实战学习-第06课-七平台发布包.zip) · [发布清单](../lessons/06-tokens-and-context-window/发布素材/发布清单.md)

从仓库根目录可用已审开场插画重建平台封面与审阅图，再以定稿原片打包。

```sh
python3 -B lessons/06-tokens-and-context-window/封面设计/render.py
python3 -B lessons/06-tokens-and-context-window/package-release.py
```

### 第六课定稿隔离复验

- 在定稿提交 `599bab7` 的隔离副本移走绿色背景的第 09–10 镜首版样片，禁用 Remotion 打包缓存，从正式入口重建 8,147 帧全片。18 章、192 条独立字幕、15,914 个 AAC 包及其时标均与定稿一致。黑色网格 v2 在两份全片里都有相同的 1,147 个视频包和 2,243 个音频包。
- 重编码画面与定稿的全片 SSIM 为 0.999505，最低值 0.995977 位于第 100 帧（从 0 起算）。逐图对照，该帧的标题、字幕和插画位置一致。在同一路径分别移走、恢复绿色样片，禁用缓存重导第 88–119 帧，两份视频逐字节一致。两种状态生成的 297 个 Remotion 打包文件也逐一相同。
- 用同一份已审插画重建的 22 张分镜与总览、8 张封面和 3 张审阅参考图均与原件逐字节一致。在隔离副本使用定稿原片和提交 `2235c7e` 的发布素材重建 ZIP，28 项及整个 ZIP 均与交付包逐字节一致。
- 清理绿色首版样片 `dist/Knowly-第06课-Token与上下文窗口-第09至10镜带声样片.mp4`，可从提交 `8c9242a` 恢复。当时保留了用于全片直接拼接的黑色网格 v2 和用于封面与全片的首镜插画。此后按每课仅留成片的要求移除独立样片，重导时从 `fee5256` 恢复。

## 第七课《RAG 工作原理》第 11–14 镜带声样片

[独立中文字幕](episodes/07-rag-basics/assets/sample.srt) · [已确认分镜](../lessons/07-rag-basics/分镜/分镜表.md)

四镜共 1 分 03.542 秒，1080 × 1920、24 fps。两次都问新版笔记应用断网能否打开正文。模型、问题和答题要求相同，可以沿着 A、B 两段资料的位置找出差别。

| 样片时间 | 镜头 | 画面中可以核对什么 |
| --- | --- | --- |
| 00:00.000–00:14.583 | 11 | 搜索范围收至第一条。问完“谁排第一”留约一秒，再揭晓旧版说明 A。按版本筛掉 A 后，没有原文可以发送。 |
| 00:14.583–00:33.917 | 12 | 模型收到用户版本和问题，原文栏为空。它回答“根据本轮资料，无法确认。”顺着检索排名可以看到，新版说明 B 停在第二位。 |
| 00:33.917–00:43.292 | 13 | 搜索恢复前两条。旧版 A 被送入模型的资料栏，新版 B 留在候选区。用户的“我用的是新版笔记应用”固定在下方，可一路对照。 |
| 00:43.292–01:03.542 | 14 | 顺着回答末尾的引用 A 查回原文，能看到“已下载的笔记”出自旧版说明。再对照用户的新版问题，以及按要求应给的回答。 |

Studio 合成为 `RagEvidenceSample`。刘飞 2.0 原声、词级时标和按录音校准的揭晓帧均已归档。画面和 44 条字幕共用同一条时间线。从仓库根目录可用归档原声复建音轨和字幕，再导出一份 MP4。[原始录音清单](episodes/07-rag-basics/assets/source/manifest.json) · [逐帧时间线](episodes/07-rag-basics/assets/sample.json)

```sh
python3 video/episodes/07-rag-basics/prepare-sample.py
python3 video/episodes/07-rag-basics/render-sample.py dist/Knowly-第07课-第11至14镜重渲染.mp4
```

## 第七课《RAG 工作原理》定稿

主公确认的完整审片 v1 即第七课定稿，沿用提交 `8e948d1` 中的原文件。[播放定稿 MP4](../dist/Knowly-第07课-RAG工作原理-完整审片-v1.mp4) · [独立中文字幕](../lessons/07-rag-basics/中文字幕.srt) · [完整旁白](episodes/07-rag-basics/assets/lesson-liufei.m4a) · [逐镜时间线](episodes/07-rag-basics/assets/full-timing.json) · [制作复盘](../docs/production.md#第七课定稿复盘)

全片 4 分 11.625 秒，1080 × 1920、24 fps，共 17 镜、154 条字幕。开场问好取自第六课已审的同一句录音。从第 02 镜定义检索增强生成，第 03 镜演示检索、选择材料和生成回答，第 04 镜用开卷考试作类比，第 05 镜开始笔记案例。

| 全片时间 | 审阅位置 |
| --- | --- |
| 01:15.667–01:19.667 | 第 06 镜问完“你会拿哪一段”后留下 4 秒。新版用户的问题和三份原文同时可读。 |
| 02:21.333–03:24.875 | 第 11–14 镜直接使用已通过的样片。四镜的视频流、随画面的字幕和 AAC 原声按同一时间偏移接入，独立 SRT 中的 44 条字幕同时平移。 |
| 03:53.625–03:59.625 | 第 16 镜是一个假设练习。问句收音后，B 原文、假设回答、引用和两道问题同屏保留 6 秒，再转入下一课。 |

Studio 合成为 `RagLesson`。从仓库根目录运行以下命令，使用归档的刘飞 2.0 录音、词级时标和已通过样片重建。准备脚本需要 FFmpeg 和 Python 的 PyAV。导出时只渲染样片前后的镜头，封装后逐包校验样片的画面、音频及其时间偏移。[录音清单](episodes/07-rag-basics/assets/full-voice/source/manifest.json) · [题目停顿与关键词起音](episodes/07-rag-basics/full-cue-calibration.json)

新录的部分在 AAC 编码时关闭感知噪声替代（PNS）。连续解码整条旁白时，进入已审片段的解码器因此保留了与单独播放样片一致的噪声状态。导出脚本还会从完整 MP4 的开头解码，核对样片区间的 3,050,000 个音频采样。

定稿 MP4 的 SHA-256 为 `7140f91a3afbdd59a2b35ac812dc034f0d224df06200d60b36fe9b0729d59e6b`。

```sh
python3 video/episodes/07-rag-basics/prepare-full.py
python3 video/episodes/07-rag-basics/render-full.py dist/Knowly-第07课-RAG工作原理-完整重渲染.mp4
```

### 第七课定稿隔离复验

在提交 `8e948d1` 的隔离副本中，移开 17 张逐镜审图、3 张总览和 1 张首镜网格对照图，保留开场插画与已审样片。从归档录音重建样片与全片的音轨、字幕及时标，6 个文件均与原件逐字节一致。在同一路径分别移开和恢复这 21 张图，禁用 Remotion 打包缓存，两次生成的 296 个文件逐一相同。分镜表仍链接这些图，作为审阅记录保留。

从全片导出入口重建的 6,039 帧与定稿逐帧显示时刻一致，17 章、154 条字幕、11,796 个 AAC 包及整轨解码后的音频采样一致。第 11–14 镜的 1,525 帧画面、3,050,000 个音频采样及 44 条平移后的字幕也与独立样片一致。

重导画面与定稿有轻微像素差异，全片 SSIM 为 0.999550，最低值 0.995823 出现在第 120 帧（帧号从 0 起算）。在同一路径保留所有审阅图，重复导出这一帧的无损图像，开场插画区域也有微差。第 08 镜 B 卡片刚移动的第 2706 帧，移图和恢复后的无损画面逐像素一致。

### 第七课七平台发布包

[七平台发布包](../dist/知识库实战学习-第07课-七平台发布包.zip)沿用第六课的 28 项结构。根目录放同一份定稿 MP4，七个平台目录共含 8 张封面和 15 份文案，另附发布清单和 3 张审阅参考图。封面复用本课首镜插画。B 站和 YouTube 的章节均已与定稿时码核对，TikTok 从片中选封面可定位到 01:16。[逐平台发布清单](../lessons/07-rag-basics/发布素材/发布清单.md)

从仓库根目录重建封面，再用定稿原片打包。已在干净目录仅用原插画、排版脚本、文案、清单和定稿原片重建，11 张 JPG 及整个 ZIP 均与交付件逐字节一致。ZIP 的 SHA-256 为 `8f8a9ee6d6e9f339e2dedb71cf0f26bf32f24323d824c69f9a41eb2340b96b3f`。

```sh
python3 -B lessons/07-rag-basics/封面设计/render.py
python3 -B lessons/07-rag-basics/package-release.py
```

## 第八课《知识数据来源》定稿

2026-12-01，主公确认完整审片 v2 为定稿，片长 3 分 01.367 秒，含 12 镜、105 条中文字幕。前 33.23 秒沿用已通过的 v3 开场。第 04 镜的“大家好，我是吗喽小李”使用系列已审问候语。第 08、09 镜使用修订后的配音。[观看定稿](../dist/Knowly-第08课-知识数据来源-完整审片-v2.mp4) · [定稿口播](../lessons/08-knowledge-data-sources/口播稿-重审版.txt) · [独立中文字幕](../lessons/08-knowledge-data-sources/中文字幕-完整审片.srt) · [定稿旁白](episodes/08-knowledge-data-sources/full/lesson-liufei.m4a) · [逐镜分镜](../lessons/08-knowledge-data-sources/分镜/重审版/分镜表.md)

第 08 镜在 1:32.90 请观众当一回客服。同一个问题又来了，客服翻到《新版说明》第 1 页，把那句话整理成表，方便下次查。先读同一行的两个答案，标题能看，正文打不开。接着画面把右侧的“不能”单独复制到知识库，留两秒让观众想想这条记录缺了什么。第 09 镜在 1:58.37 回到原格，依次划出列名和版本，补成完整回答，再按表名、行、列回查。第 10 镜回到说明书，比较新版和旧版各自的原话。[逐词时标与答题停顿](episodes/08-knowledge-data-sources/full/timing.json) · [表头下划线动效 #086](https://showheyohtaki.github.io/motion-prompt/#086)

从定稿的 1:20.87 播放至 2:20.60，可以连看第 07 镜开发者答疑录音、客服整理功能表和第 10 镜指出说明书页码。[观看定稿](../dist/Knowly-第08课-知识数据来源-完整审片-v2.mp4)

在安装项目 Node 依赖、系统 Chrome、FFmpeg 和 Python PyAV 的 Mac 上，从仓库根目录运行。第一条用归档录音重建续片 WAV、时标和完整 SRT。第二条导出到新路径，使用提交 `ba53a8a` 留存的已审开场，重渲染后九镜。只有源码压缩包时，先从该提交将开场 v3 放回 `dist/样片/第08课/`。第三条打开本课的独立 Studio 入口，合成名为 `KnowledgeDataSourcesLesson`。

```sh
python3 -B video/episodes/08-knowledge-data-sources/full/prepare-voice.py
python3 -B video/episodes/08-knowledge-data-sources/full/render.py --output /private/tmp/第08课-重导.mp4
(cd video && ./node_modules/.bin/remotion studio episodes/08-knowledge-data-sources/full/entry.jsx)
```

定稿共 5,441 帧，SHA-256 为 `881230c2f55dad43cf52ad3f7e5f1f0b8ba61acd24c549e5b85e3df47343ed1e`。已核对开场的 997 帧、1,559 个 AAC 包和 1,595,200 个解码采样。独立旁白从定稿无损抽取，8,503 个 AAC 包及其时标与片中原声一致，M4A 的 SHA-256 为 `c3c1ce1ba357f29c4159efbeee6971697421d183e632c190b8f142b2c63369bd`。

### 第八课定稿隔离复验

在提交 `ba53a8a` 的隔离副本中，将旧审片、局部试剪与渲染探针分组移走，并做一次全部移走的对照。四次关闭缓存的打包各生成 240 个文件，对应文件均逐字节一致。从归档原声重新生成的开场与续片 WAV、两份字幕和两份时标也与原件逐字节一致。

第 01–03 镜的正式导出按 SHA-256 锁定原有开场。Studio 独立入口直接预览带声的可编辑镜头。分镜绘图从定稿取开场和表格段的静帧，12 张分镜与原图逐像素一致。[制作复盘](../docs/production.md#第八课定稿复盘)

清空隔离副本的 `dist/` 后，从正式入口重导，5,441 帧的显示时刻、12 章和整轨 AAC 包与定稿一致。重新编码后的画面 SSIM 为 0.999473。差异最大的一帧在 00:59.400，重导版短暂少了两份 PDF 的标签和指向线。移走和恢复候选文件后，从源码单独导出的这一帧均显示标签，两张无损图逐像素一致。定稿保留主公看过的原片。

旧完整审片 v1 和 5 份局部审片均可从 `ba53a8a` 恢复。此前未入库的 23 项首版质检输出在本机移到该课 `.render-tmp/首版质检输出/`，逐件核对了移动前后的 SHA-256。

### 第八课七平台发布包

七个平台共用确认过的 v2 原片。八张封面取材于真实 PDF 实验，文案和缩略图把第二份文件读不出字的原因留给视频揭晓。B 站和 YouTube 的章节点从定稿取时。视频号主页与分享卡片为本地模拟。TikTok 可从定稿选用 00:14.200，此时第二份文件的结果仍是问号。[七平台发布包](../dist/知识库实战学习-第08课-七平台发布包.zip) · [平台文案、封面与选帧说明](../lessons/08-knowledge-data-sources/发布素材/发布清单.md)

在安装 Pillow 和系统中文字体的 Mac 上，从仓库根目录运行以下命令。已在隔离目录重建八张封面、三张审阅图和发布包，ZIP 内 28 个文件及整个 ZIP 均与交付版逐字节一致。ZIP 的 SHA-256 为 `ee9b27a7b4513cfc1bc520117fed3c2031c089058ff6c9d94080b27e67df2abc`。

```sh
python3 -B lessons/08-knowledge-data-sources/封面设计/render.py
python3 -B lessons/08-knowledge-data-sources/package-release.py
```

## 第八课《知识数据来源》新版开场样片

样片对应新版第 01–03 镜。第一份先成功取字。随后，观众看着同一页变成一张图片、放进第二份 PDF，带着这条线索猜同一程序能读出多少个字。实测第一份读到 21 个字符，第二份读到 0 个，计数含标点、忽略空白。[新版分镜审阅 PDF](../lessons/08-knowledge-data-sources/分镜/重审版/分镜审阅.pdf) · [对应口播](../lessons/08-knowledge-data-sources/口播稿-重审版.txt)

| 镜头 | 画面动作 | 与口播的配合 |
| --- | --- | --- |
| 01 | 划亮实际取出的原句。[#080 荧光笔标记动画](https://showheyohtaki.github.io/motion-prompt/#080) | 结果栏提前交代这个程序只取 PDF 自带的文字。读到“打开正文需要联网”时，用 0.8 秒划过后半句。 |
| 02 | 在来源小窗翻开原页，将它整页存成图，再放进第二份 PDF。[#140 翻页转场](https://showheyohtaki.github.io/motion-prompt/#140) | 提问前，画面已交代这次用同一程序取字，未做图片识字。问句后留两秒，再随旁白揭晓第二份的结果。 |
| 03 | 从第二份 PDF 取出内嵌图，推近取出的图片局部。[#028 变焦推近](https://showheyohtaki.github.io/motion-prompt/#028) | 先用第一份的四字选区演示单独取字。讲到第二份时，整张图带着两行原文一起移出，原位露出移除该图后得到的空白页。 |

第 02 镜根据教学文件的实际生成步骤制作动画。第 03 镜展示同一文件的拆解结果。两行文字在取出的 PNG 里清晰可见，旁边的残页由实验重新渲染。可直接打开输出文件核对。[取出的 PNG](../lessons/08-knowledge-data-sources/实验/图片核验/图像对象.png) · [移除图片后的页面](../lessons/08-knowledge-data-sources/实验/图片核验/剩余页面.png) · [核验记录](../lessons/08-knowledge-data-sources/实验/图片核验/证据.json) · [动画组件](episodes/08-knowledge-data-sources/revised-opening/Opening.jsx) · [Motion Prompt 许可](episodes/08-knowledge-data-sources/revised-opening/LICENSE.motion-prompt)

刘飞 2.0 的四段原声按词级时标拼接，共 997 帧、33.23 秒。第 12.90–14.90 秒留给观众作答，第 15.70 秒揭晓取字结果。在装有系统 Chrome 与 FFmpeg 的 Mac 上，从仓库根目录运行以下命令，可用留存原声重新导出。[观看定稿开场](../dist/Knowly-第08课-知识数据来源-完整审片-v2.mp4) · [21 条独立字幕](episodes/08-knowledge-data-sources/revised-opening/subtitles.srt) · [配音与揭晓时标](episodes/08-knowledge-data-sources/revised-opening/timing.json)

```sh
python3 -B video/episodes/08-knowledge-data-sources/revised-opening/prepare-voice.py
node video/episodes/08-knowledge-data-sources/revised-opening/render.mjs
```

## 第八课《知识数据来源》首版四镜带声样片

首版导出了第 07–10 镜，长 45.6 秒。历史视频留存在提交 `ba53a8a` 的 `dist/样片/第08课/`。[首版审阅记录](../lessons/08-knowledge-data-sources/分镜/审阅记录.md#带声样片送审)

样片合成 `KnowlyKnowledgeDataSourcesSample` 为 1080×1920、30 fps。连续网格沿用第 07 课的 `DepthGrid`。完整保留问句源音频后向上取整到帧，再留 120 帧静音。两个结果分别按对应词时标揭晓。[动画组件](episodes/08-knowledge-data-sources/scenes/PdfSourceSample.jsx) · [合成入口](episodes/08-knowledge-data-sources/Sample.jsx)

2026-12-01 使用同一 Agent Plan 账号恢复浏览器登录后，已合成四段刘飞 2.0 旁白。PDF 实验复跑结果与留存记录一致。音轨准备的 14 项测试和导出检查的 27 项测试均通过。[独立字幕](episodes/08-knowledge-data-sources/assets/sample-07-10/subtitles.srt) · [音轨与时标核对记录](episodes/08-knowledge-data-sources/assets/sample-07-10/prep-verification.json)

真实的四份原声响应与媒体齐备后，从仓库根目录重建。准备脚本拒绝空响应、缺词时标或口播摘要不符，不会补造音频或时标；导出入口使用隔离合成，避免打包历史已清理媒体，静音画面编码后直接复制已锁定AAC音轨。

```sh
python3 -B video/episodes/08-knowledge-data-sources/prepare-sample.py
/opt/homebrew/opt/node@24/bin/node video/episodes/08-knowledge-data-sources/render-sample.mjs
```

首版 MP4 的 SHA-256 为 `354eb57fa550ab4eaba569b3538e59207b0be28784e96406449254626b52eaee`。导出保留 Remotion 的全范围 4:2:0，FFprobe 识别为 `yuvj420p`。核对了 1,368 帧、22 条字幕、120 帧静音与两处揭晓帧。

## 第九课《PDF / Word 解析》带声样片

两段样片的画面与内嵌字幕已接入定稿，Word 段从 01:25.433 开始，练习段从 02:51.200 开始。下表时码以各样片开头为起点。[观看定稿](<../dist/Knowly-第09课-PDF与Word解析-完整审片-v1.mp4>)

| 样片 | 画面与口播 | 追加作答时间 | 揭晓时码 |
| --- | --- | --- | --- |
| Word 漏读与读回 | 第 07–10 镜，共 56.63 秒，按三条原话揭晓，再沿读取路径找到漏掉的表 | 3 秒 | 00:48.333，“不能”进入目标格 |
| 导出功能表练习 | 第 13–14 镜，共 38.30 秒，完整呈现三行三列的新表，先选行列再显示答案 | 4 秒 | 00:24.300，标出基础版不支持导出全部笔记 |

样片使用 Agent Plan 刘飞 2.0 原声、词级时标和共享 `DepthGrid`。两处停顿从各自完整解码的问句音段之后追加。每处揭晓的字幕与目标格共用同一帧事件。已从实际 MP4 抽检揭晓前后、停顿和读回动作。[Word 字幕](episodes/09-pdf-word-parsing/sample/word.srt) · [练习字幕](episodes/09-pdf-word-parsing/sample/practice.srt) · [逐镜时标](episodes/09-pdf-word-parsing/sample/timing.json)

已审样片在 `0c8e5ac` 的 `dist/样片/第09课/`。要从动画和原声重新生成可供审阅的样片，用下列命令导出到临时目录。

```sh
sample=video/episodes/09-pdf-word-parsing/sample
python3 -B "$sample/prepare.py"
node "$sample/render.mjs" /private/tmp/第09课-样片重导
```

也可以用 Remotion Studio 打开 `sample/entry.jsx`。Word 和练习的合成名分别是 `Knowly09WordSample` 和 `Knowly09PracticeSample`。

## 第九课《PDF / Word 解析》定稿

2026-12-02，主公确认完整审片 v1 为定稿。全片共 14 镜和 104 条中文字幕，时长 3 分 29.5 秒。[观看定稿 MP4](<../dist/Knowly-第09课-PDF与Word解析-完整审片-v1.mp4>) · [定稿旁白](episodes/09-pdf-word-parsing/full/lesson-liufei.m4a) · [独立中文字幕](<../lessons/09-pdf-word-parsing/中文字幕-完整审片.srt>) · [逐镜时间线](episodes/09-pdf-word-parsing/full/timing.json)

第 01–06、11–12 镜用刘飞 2.0 新录旁白，按分镜补齐开场、PDF 取字和分格、客服回扣与版式核对。第 07–10、13–14 镜直接复用已审样片的视频包和内嵌字幕。整条音轨在采样点拼接原声再统一编码为 AAC，两次作答分别保留 3 秒和 4 秒。[两段样片包校验与成片规格](episodes/09-pdf-word-parsing/full/render-verification.json)

Word 反转从 01:25.433 开始，客服回答开场问题从 02:22.067 开始，导出功能表练习从 02:51.200 开始。定稿旁白从获审原片复制 AAC 音轨，解码后的音频哈希与片中音轨一致。M4A 的 SHA-256 为 `a031a437226e92e61d70b460cc14cfcd854624429731eeb92c67d2431701fa93`。

全片合成名为 `Knowly09FullLesson`。下列命令从仓库根目录运行，需要 Node.js 24、系统 Chrome、FFmpeg 和包含 `0c8e5ac` 的 Git 历史。重导从该提交取出两段已审样片并核对校验值，从留存原声重建全片旁白。导出时另选文件名，保留已审原片。

```sh
npm --prefix video run prepare:assets -- 09-pdf-word-parsing
node video/episodes/09-pdf-word-parsing/full/render.mjs /private/tmp/第09课-重导.mp4
```

准备完成后，用 `video/node_modules/.bin/remotion studio video/episodes/09-pdf-word-parsing/full/entry.jsx` 打开本课的独立可编辑合成。此入口也适用于没有 Git 历史的源码归档。

### 第九课定稿隔离复验

在没有 `dist/` 的隔离副本里，从留存原声重建完整 WAV、字幕和时间线，文件逐字节一致。全片重导共 6,285 帧，显示时刻、两段样片视频包和 9,822 个 AAC 包与定稿一致。重新渲染的画面存在轻微像素差异，全片 SSIM 为 0.999611。抽看差异最大的两帧，画面文字、字幕和构图一致。

在同一副本恢复两份旧样片，再生成 00:31.200 和 02:28.267 的无损静帧，与移走时逐像素一致。两份旧 MP4 已从 `dist/` 清理，可从 `0c8e5ac` 恢复。发布包始终使用获审原片。定稿 SHA-256 为 `36e816933ee27fd76f5ab0a66d476f012da0a8fdc99423464b7207077c6ce1a3`。

### 第九课七平台发布包

包内成片与定稿逐字节一致。八张封面取材于实测文档，问句保留 Word 读取结果的悬念。TikTok 选帧为 01:40.000。视频号主页与分享卡片为本地模拟。在没有旧样片的隔离副本重建 ZIP，28 项内容和整个 ZIP 均逐字节一致。ZIP 的 SHA-256 为 `290bf46563eea77ab526c4963a18b020183ec1bec0c347c4254e3e9d5c053333`。[七平台发布包](<../dist/知识库实战学习-第09课-七平台发布包.zip>) · [平台文案和封面](<../lessons/09-pdf-word-parsing/发布素材/发布清单.md>)

从仓库根目录运行下列命令重建八张封面、三张审阅图和发布包。封面排版需要系统中文字体与 Pillow。

```sh
python3 -B lessons/09-pdf-word-parsing/封面设计/render.py
python3 -B lessons/09-pdf-word-parsing/package-release.py
```

## 第十课《HTML 网页解析》带声样片

样片覆盖第 03–05 镜的反转段，共 1,806 帧，60.2 秒。观众先看到浏览器选中新版、点一下换成旧版，再猜程序去掉标签后能否读到旧版那句，最后按实测 13 行揭晓。[观看样片](<../dist/样片/第10课/Knowly-第10课-网页去标签反转-带声样片.mp4>) · [字幕](episodes/10-html-parsing/reversal.srt) · [逐镜时标](episodes/10-html-parsing/timing.json)

| 镜头 | 样片时码 | 验收点 |
| --- | --- | --- |
| 第 03 镜 | 00:00.000–00:26.067 | 念到“点一下旧版”时，下方出现选中旧版的同一页 |
| 第 04 镜 | 00:26.067–00:42.700 | 问句末字“吗”在 00:39.520 收音，00:39.700 起追加 3 秒静音，浏览器、读法和问号一直保留 |
| 第 05 镜 | 00:42.700–01:00.200 | 第 1,691 帧字幕切到“旧版那句也在。”，第 10 行与底色同帧出现，前一帧仍未显示 |

旁白为 Agent Plan 刘飞 2.0 原声，逐镜保存服务端字级时标。`prepare.py` 先核对时标拼出的文字与确认口播一致，再用实测 JSON 的 SHA-256 核对网页样本，把页面文字写入时间线。`voice.py` 只合成缺少或与口播不符的镜头。

```sh
lesson=video/episodes/10-html-parsing
python3 -B "$lesson/voice.py"
python3 -B "$lesson/prepare.py"
node "$lesson/render.mjs" /private/tmp/第10课-样片重导 reversal
```

也可以用 Remotion Studio 打开 `entry.jsx`，合成名为 `Knowly10ReversalSample`。

## 第十课《HTML 网页解析》完整审片

完整审片 v2 共 13 镜、147 条中文字幕，8,250 帧，4 分 35 秒，1080 × 1920、30 fps。第 03–05 镜沿用已审样片的画面和原声，其余 10 镜按分镜补齐。v1 在第 07、09–11 镜有 5 处单帧截图错乱，单独重渲同帧画面正常，连续导出 400 帧三次也未复现。改用软件渲染后，整条导出出现 59 处，因此未采用。v2 改为每镜单独开浏览器导出，拼接后逐帧检查。某帧与前后帧都差异很大、前后帧却相近，即判为闪烁，只重导所在镜头，三轮仍有则报错。v2 首轮即无闪烁，镜头切点与揭晓帧和 v1 的 SSIM 均不低于 0.9959。v1 可从 `fbb8ad0` 恢复。[观看完整审片](<../dist/Knowly-第10课-HTML网页解析-完整审片-v2.mp4>) · [独立中文字幕](<../lessons/10-html-parsing/中文字幕-完整审片.srt>) · [逐镜时间线](episodes/10-html-parsing/timing.json) · [分镜表](<../lessons/10-html-parsing/分镜/分镜表.md>)

| 审阅点 | 全片时码 | 验收点 |
| --- | --- | --- |
| 第 04 镜作答 | 01:12.700–01:15.700 | 问句收音后追加 3 秒静音 |
| 第 05 镜揭晓 | 01:29.367 | 第 2,681 帧字幕切到“旧版那句也在。”，第 10 行同帧亮起 |
| 第 12 镜作答 | 04:10.533–04:14.533 | 问句收音后追加 4 秒静音 |
| 第 13 镜揭晓 | 04:15.667 | 第 7,670 帧字幕切到“这句话在专业版那一框。”，专业版标注同帧出现 |

样片和全片共用 `Visuals.jsx`、`timing.json` 和 `entry.jsx`，全片合成名为 `Knowly10Full`。从仓库根目录运行下列命令，用留存原声重建旁白和字幕，再另选目录导出，保留已审原片。

```sh
python3 -B video/episodes/10-html-parsing/prepare.py
node video/episodes/10-html-parsing/render.mjs /private/tmp/第10课-全片重导 full
```

## 第十课《HTML 网页解析》定稿

2026-12-02，主公确认完整审片 v2 为定稿。全片共 13 镜和 147 条中文字幕，时长 4 分 35 秒。定稿 SHA-256 为 `39bf5e01e3bc20ce1d73b1bf1bee9ad2f01d99d3ae6e6661214e4e6eee543d3a`。[观看定稿 MP4](<../dist/Knowly-第10课-HTML网页解析-完整审片-v2.mp4>) · [定稿旁白](episodes/10-html-parsing/lesson-liufei.m4a) · [独立中文字幕](<../lessons/10-html-parsing/中文字幕-完整审片.srt>) · [逐镜时间线](episodes/10-html-parsing/timing.json)

定稿旁白从定稿 MP4 无损复制 AAC 音轨，解码后的 PCM 与片中音轨一致。M4A 的 SHA-256 为 `9180767ea12e54e7eda5a7b1319efa18a6c4db7e6e21de6deef9f6b46e35bd7e`。

### 第十课七平台发布包

包内成片与定稿逐字节一致。八张封面取材于本课浏览器实测截图，问句保留去掉标签后能否读对的悬念。TikTok 选帧为 01:14.000。视频号主页与分享卡片为本地模拟。小红书正文采用纯文本 `#话题`。ZIP 共 28 项，重建后整个 ZIP 逐字节一致，SHA-256 为 `d6ff86bd486f996f19e555ca185a5928665be757298c2140b51cb5cf5695c450`。[七平台发布包](<../dist/知识库实战学习-第10课-七平台发布包.zip>) · [平台文案和封面](<../lessons/10-html-parsing/发布素材/发布清单.md>)

从仓库根目录运行下列命令重建八张封面、三张审阅图和发布包，再核对七平台正文首行和话题。封面排版需要系统中文字体与 Pillow。

```sh
uv run --with pillow python -B lessons/10-html-parsing/封面设计/render.py
python3 -B lessons/10-html-parsing/package-release.py
python3 -B .agents/skills/knowly-video-production/scripts/check-release-copy.py \
  'dist/知识库实战学习-第10课-七平台发布包.zip' \
  --first-line '知识库实战学习 · 第 10 课《HTML 网页解析》' \
  --topics 知识库 网页解析 HTML 学习笔记 AI新手村 vibecoding AI编程 RED精选作者评选
```

## 第十一课《OCR 文本识别》带声样片

主样片覆盖第 04–07 镜，时长 67.7 秒。续费练习覆盖第 11–12 镜，时长约 42.53 秒。两段都使用 1080 × 1920、30 fps 和方舟刘飞 2.0 原声。[OCR 识别对照](<../dist/样片/第11课/Knowly-第11课-OCR识别对照-带声样片.mp4>) · [续费核对练习](<../dist/样片/第11课/Knowly-第11课-续费核对练习-带声样片.mp4>) · [主样片字幕](episodes/11-ocr-text-recognition/reversal.srt) · [练习字幕](episodes/11-ocr-text-recognition/practice.srt)

| 片段 | 片内时间 | 审阅点 |
| --- | --- | --- |
| 第 04 镜 | 00:16.033 | 念到“空”时显示 PDF 直接取字的结果 |
| 第 06 镜 | 00:40.467 | 清晰图切到模糊副本，图框位置、宽高完全一致 |
| 第 06 镜 | 00:48.000–00:52.000 | 问句收音后保留模糊图和问号，连续 120 帧 |
| 第 07 镜 | 01:06.100 | 配音读到字母 B，实测字母、圈选与答案字幕同帧出现，结果保留至片尾 |
| 第 11 镜 | 00:19.467–00:23.467 | 问句收音后同时保留原图、假设结果和用户问题，连续 120 帧 |
| 第 12 镜 | 00:24.367 | 读到单独的“不”字时，原图圈选与对应字幕同帧出现 |

[样片时间线](episodes/11-ocr-text-recognition/timing.json)根据原声和服务端字级时标生成。关键时点用离线语音识别和波形核对，校订值绑定原声 SHA-256。两处作答在完整解码的问句音段后各追加 4 秒静音。主样片在第 07 镜原声结束后留 1.3 秒看清实测结果。两段 MP4 的声画等长，逐帧扫描未发现单帧闪烁，揭晓前后的标注与字幕已逐帧核对。

Remotion Studio 合成为 `Knowly11OcrReversalSample` 和 `Knowly11OcrPracticeSample`。在安装了系统 Chrome 和 FFmpeg 的 Mac 上，从仓库根目录用留存原声重建。导出到新目录可保留审阅版。

```sh
python3 -B video/episodes/11-ocr-text-recognition/prepare.py
node video/episodes/11-ocr-text-recognition/render.mjs /private/tmp/第11课-样片重导
```

本次使用第十一课独立入口预览。当前系列入口还引用第 03 课已归档的审片母版。工作区缺少该文件时，在 `video/` 下打开 `./node_modules/.bin/remotion studio episodes/11-ocr-text-recognition/entry.jsx --no-open`。

## 第十一课《OCR 文本识别》完整审片

完整审片 v2 覆盖 12 镜，6,534 帧，时长 3 分 37.8 秒，画幅 1080 × 1920，30 fps。第 12 镜由刘飞 2.0 补录。客服先按假设的 OCR 结果答错，再翻回原图找出漏掉的“不”，最后给出核对后的回答。第 10 镜“能”和“不能”的字幕按原声重新定时。第 04–07 镜和第 11 镜保留带声样片的原画面，两次作答各停 4 秒。[完整审片 v2](<../dist/Knowly-第11课-OCR文本识别-完整审片-v2.mp4>) · [117 条独立中文字幕](<../lessons/11-ocr-text-recognition/中文字幕-完整审片.srt>) · [全片时间线](episodes/11-ocr-text-recognition/full-timing.json)

| 审阅点 | 全片时码 |
| --- | --- |
| 第 04 镜给出直接取字结果 | 00:55.833 |
| 第 06 镜在同一位置等大切换清晰图和模糊图 | 01:20.267 |
| 第 06 镜作答 | 01:27.800–01:31.800 |
| 第 07 镜揭晓 B | 01:45.900 |
| 第 10 镜“能”与“不能”的字幕 | 02:39.133–02:40.467 |
| 第 11 镜作答 | 03:01.733–03:05.733 |
| 第 12 镜只看 OCR 给出错误答复 | 03:09.667 |
| 客服翻回《会员续费说明》原图 | 03:12.667 |
| 原图圈出漏掉的“不” | 03:20.500 |
| 给出核对后的正确答复 | 03:23.333 |

复用的 2,735 个样片视频包通过内容、时长和时间戳比对。第 01–11 镜编码前的 PCM 与 v1 逐采样一致。整条旁白统一编码为 48 kHz AAC。逐帧扫描未见单帧闪烁。片尾从成片抽查错答、打开原图、圈字和正确答复的切点。配音内容用离线语音识别和波形核对，实际听感待审阅。[导出核验记录](episodes/11-ocr-text-recognition/full-render-verification.json) · [片尾起音校准](episodes/11-ocr-text-recognition/voice/revisions/v2/12-alignment.json)

从仓库根目录用归档配音重建。不需要重新调用方舟。独立 Studio 入口为 `full-entry.jsx`，合成为 `Knowly11OcrFull`。

```sh
python3 -B video/episodes/11-ocr-text-recognition/full_voice.py
node video/episodes/11-ocr-text-recognition/render-full.mjs /private/tmp/第11课-完整审片重导.mp4
```

## 第十一课《OCR 文本识别》定稿

2026-12-03，主公确认完整审片 v2 为定稿。全片共 12 镜、117 条中文字幕，时长 3 分 37.8 秒。定稿 SHA-256 为 `2c4ddd07aaddfd377e0a246f9b79d4e2b3d2038b30b1be6ad2dacf5af054ba3b`。[观看定稿 MP4](<../dist/Knowly-第11课-OCR文本识别-完整审片-v2.mp4>) · [定稿口播](<../lessons/11-ocr-text-recognition/口播稿.txt>) · [独立中文字幕](<../lessons/11-ocr-text-recognition/中文字幕-完整审片.srt>) · [逐镜分镜](<../lessons/11-ocr-text-recognition/分镜/分镜表.md>)

定稿旁白从 MP4 复制，10,211 个 AAC 包的内容和时间戳逐一相同。归档 M4A 的 SHA-256 为 `a27fd97ba3c8587f1d16e38401564c63e01c87184bd53fde7a732ccdf05d0f8e`。[定稿旁白](episodes/11-ocr-text-recognition/lesson-liufei.m4a)

### 第十一课七平台发布包

八张封面取自清晰原图和模糊副本。视频号主页和分享卡片经过本地缩略图检查，TikTok 选帧为 01:29.000。B 站列出 12 章，YouTube 合并一组短镜后列出 11 章。小红书正文采用纯文本 `#话题`。ZIP 共 28 项，包内成片与定稿逐字节一致。ZIP 的 SHA-256 为 `e37668a17a5b16ed65f9615c8acfdcfae6556eb11d8a0fb9149bc7216fcc75de`。[七平台发布包](<../dist/知识库实战学习-第11课-七平台发布包.zip>) · [平台清单及文案](<../lessons/11-ocr-text-recognition/发布素材/发布清单.md>) · [封面总览](<../lessons/11-ocr-text-recognition/封面设计/七平台封面联系表-本地审阅.jpg>)

从仓库根目录运行下列命令。封面排版需要 Pillow 和 macOS 中文字体。

```sh
uv run --with pillow python -B lessons/11-ocr-text-recognition/封面设计/render.py
python3 -B lessons/11-ocr-text-recognition/package-release.py
python3 -B .agents/skills/knowly-video-production/scripts/check-release-copy.py \
  'dist/知识库实战学习-第11课-七平台发布包.zip' \
  --first-line '知识库实战学习 · 第 11 课《OCR 文本识别》' \
  --topics 知识库 文本识别 OCR 学习笔记 AI新手村 vibecoding AI编程 RED精选作者评选
```

### 第十一课定稿隔离复验

以 `1e6ddaf` 为基线，在隔离副本移走完整审片 v1。从留存原声重建字幕与时轴，再用独立入口禁缓存重导。全部 6,534 帧的显示时刻和 10,211 个 AAC 包与定稿逐项一致。字幕和时轴逐字节一致。重新编码的画面有微差，全片 SSIM 为 0.999666。在同一路径恢复 v1 后再移走，11 张无损关键帧逐像素一致。第 02 镜末帧的微差在两次都移走 v1 的截图中也出现。

旧审片缺席时重建了八张封面、三张审阅图及七平台 ZIP，均与交付文件逐字节一致。清理范围是 `dist/Knowly-第11课-OCR文本识别-完整审片-v1.mp4`，可从 `8ab2954` 恢复。两段带声样片是全片重导输入，随可编辑工程留档。

## 第十二课《数据清洗与去重》带声样片

两段竖屏样片均为 1080 × 1920、30 fps，使用刘飞 2.0 配音。下列时码分别从各自样片的开头算起。

| 样片 | 片内时间 | 看什么 |
| --- | --- | --- |
| [版本遮挡与误合并](../dist/样片/第12课/Knowly-第12课-版本遮挡与误合并-带声样片.mp4) | 00:07.633–00:10.633 | 48 小时和 24 小时并排显示。作答期间遮住两个版本，保留问句字幕。 |
| 同上 | 00:11.800 起 | 揭开两栏，分别读到“新版”和“旧版”，随后补上出处。 |
| 同上 | 00:28.767、00:38.267 | 先标示实验约定的 85 分门槛，再标示两条原句实际算出的 93.75 分。00:44.800 出现旧版查询结果“找到 0 条”。 |
| [导出规定判断](../dist/样片/第12课/Knowly-第12课-导出规定判断-带声样片.mp4) | 00:21.667–00:26.667 | 两栏原句、页顶“登录”和问题同时留屏，观众有 5 秒判断哪些内容该留。 |
| 同上 | 00:31.933、00:33.167 | 念到“不能”和“可以”时，分别在对应的原句下划线。00:37.633 出现引用基础版原句的客服答复。 |

版本名沿中线揭开，用 [#005 遮罩显现](https://showheyohtaki.github.io/motion-prompt/#005)。分数和否定词分别使用 [#080 荧光笔标记动画](https://showheyohtaki.github.io/motion-prompt/#080) 与 [#086 下划线动画](https://showheyohtaki.github.io/motion-prompt/#086)。效果跟随原声词级时标，在一次揭晓后停住，便于观众对照原文。

两段样片分别为 1,411 帧和 1,336 帧。成片画面取帧核对了遮挡、分数和划线的先后顺序，逐帧扫描通过单帧闪烁检查。两段成片的音轨解码后与各自 M4A 逐采样一致，3 秒和 5 秒作答区间均为静音。配音已用离线语音识别核对问尾、数字及否定词，听感待审阅。[误合并字幕](../dist/样片/第12课/Knowly-第12课-版本遮挡与误合并-带声样片.srt) · [导出练习字幕](../dist/样片/第12课/Knowly-第12课-导出规定判断-带声样片.srt) · [镜头、词组与字幕时标](episodes/12-data-cleaning-and-deduplication/sample-timing.json)

从仓库根目录运行以下命令，可以用留存的六段原声重建时轴和音轨，并导出到另一个目录。两段合成的 Studio ID 为 `Knowly12-merge` 与 `Knowly12-practice`。在 `video/` 下运行 `./node_modules/.bin/remotion studio episodes/12-data-cleaning-and-deduplication/sample-entry.jsx` 可独立预览。

```sh
python3 -B video/episodes/12-data-cleaning-and-deduplication/prepare-samples.py
node video/episodes/12-data-cleaning-and-deduplication/render-samples.mjs /private/tmp/第12课-样片重导
```

## 第十二课《数据清洗与去重》完整审片

完整审片 v1 共 14 镜，6,890 帧，1080 × 1920，30 fps。第 05–07 镜和第 12–13 镜直接接入通过的两段样片。其余九镜按刘飞 2.0 原声编排。[完整审片 MP4](<../dist/Knowly-第12课-数据清洗与去重-完整审片-v1.mp4>) · [134 条中文字幕](<../lessons/12-data-cleaning-and-deduplication/中文字幕-完整审片.srt>) · [整课音轨](episodes/12-data-cleaning-and-deduplication/lesson-liufei.m4a) · [镜头与字幕时轴](episodes/12-data-cleaning-and-deduplication/full-timing.json)

| 全片时码 | 画面 |
| --- | --- |
| 01:18.867–01:21.867 | 两个时限保持可见，版本名遮住，留 3 秒作答。 |
| 01:49.500 → 01:56.033 | 先看 A、B 的字面相似度 93.75 分，再按旧版检索，找到 0 条。 |
| 02:04.033 → 02:13.167 | 客服按新版资料给出假设答复“还没过期”。打开旧版栏目，在原文中标出 24 小时。 |
| 02:22.467 → 02:26.600 | 新版一条正文带 A、C 两处出处，旧版 B 另存。 |
| 02:40.800 → 02:46.167 | 先后出现昨天 10 点、今天 10 点和今天 12 点，同一比例尺标出有效期 24 小时和逾期 2 小时。 |
| 03:09.767–03:14.767 | 基础版和专业版原句留屏，给观众 5 秒判断能否合并。 |
| 03:20.033 → 03:21.267 | 基础版的“不能”和专业版的“可以”依次划线。 |
| 03:40.900 → 03:43.833 | 两个答案分别指回原来的栏目，再预告长说明书分段。 |

第 09 镜的“24”和第 11 镜的“2”沿用样片的荧光笔动效。两次标记在旁白念到对应数词时从左向右铺开，原文和时间刻度留在屏幕上。第 11 镜对齐“两”的起音后，完整答复再多留 1 秒供阅读。[Motion Prompt #080 荧光笔标记动画](https://showheyohtaki.github.io/motion-prompt/#080)

整课配音从留存原声拼接，统一编码为 48 kHz AAC。两段已审样片编码前的 PCM 与原时标一致。在完整 MP4 中逐包核对了这五镜的 2,747 个视频包和显示时刻，最终音轨的 10,767 个 AAC 包与整课 M4A 一致。扫描 6,890 帧未检出单帧闪烁，134 条字幕均在安全区。在独立目录中用归档原声重建，输出音轨、时轴和 SRT 与审片版逐字节一致。旁白已用离线语音识别核对，署名声调和整体语气待人工试听。[导出核验记录](episodes/12-data-cleaning-and-deduplication/full-render-verification.json)

从仓库根目录运行以下命令。第一行使用已经保存的录音。第二行预览 14 镜的最后一帧，第三行将整片导出到独立路径，第四行复核导出文件。Studio 合成为 `Knowly12Full`，独立入口为 `episodes/12-data-cleaning-and-deduplication/full-entry.jsx`。

```sh
python3 -B video/episodes/12-data-cleaning-and-deduplication/full_voice.py
node video/episodes/12-data-cleaning-and-deduplication/render-full.mjs --stills /private/tmp/第12课-末帧
node video/episodes/12-data-cleaning-and-deduplication/render-full.mjs /private/tmp/第12课-完整审片重导.mp4
node video/episodes/12-data-cleaning-and-deduplication/render-full.mjs --verify /private/tmp/第12课-完整审片重导.mp4
```

## 第十四课《Chunking 策略》刘飞 2.0 配乐定稿

2026 年 12 月 7 日定稿。七个平台使用同一份 4 分 40.67 秒的竖屏成片。正式包内的 MP4 与 SRT 同名，分别与通过审片的原件逐字节一致。[正式发布包](../dist/知识库实战学习-第14课-七平台发布包.zip) · [定稿 MP4](../dist/Knowly-第14课-刘飞2.0-紧凑版审片.mp4) · [中文字幕](../lessons/14-chunking-strategies/中文字幕-刘飞2.0紧凑版.srt) · [发布清单与 SHA-256](../lessons/14-chunking-strategies/发布素材/发布清单.md#工程归档) · [实机切口、读屏时码与重建命令](../lessons/14-chunking-strategies/课程原稿.md#刘飞-20-配乐定稿)

剪辑使用已归档的 Seed Audio 1.5 整课录音。旁白、音乐、纸声分别留有音轨，调整配乐时可直接重混。[逐镜时轴](episodes/14-chunking-strategies/liufei-paced-timing.json) · [混音脚本](episodes/14-chunking-strategies/mix-liufei.py) · [成片核验](episodes/14-chunking-strategies/liufei-paced-render-verification.json)

### 第十四课定稿隔离复验

以 `e872d3b41` 为基线，在隔离副本从 Seed 原声、逐字时标和实拍截图重建 23 镜。旧试片、旧录音、旧时轴和原渲染缓存均移出。重导时，启动 Node 的环境中须能运行 `python3 -c "import av, numpy"`。23 镜各自从空缓存导出。干声、音乐与纸声分轨、混音、逐镜时轴及 127 条字幕与定稿逐字节相同。重导 MP4 的 23 章及连续解码音频也与定稿一致。

重新渲染的 8,420 帧与通过版的平均 SSIM 为 0.999402。差异最大的一帧位于 01:51.100，两边均展示 100 字符设置下第 4、5 块的原句、切口和同一句字幕。在同一路径移走、放回旧资料，两次构建的 236 个渲染输入文件完全相同。两种状态下单独导出的第 756 帧和第 3,333 帧 PNG 也逐像素相同。正式发布包封存于 `a7abd223c`，其中的 MP4 与通过版原片逐字节相同。

在另一份副本从八张定稿 JPG 重建封面 ZIP、联系表及两张视频号预览，再重建 23 项封面与文案素材包，均与原件逐字节相同。正式发布包的离线清单可打开其余全部 28 个文件。分别用旧成片、旧字幕、错置的横版封面及仅含封面的 ZIP 试打包，四种情况均中止，原有正式包完好。[发布清单与校验值](../lessons/14-chunking-strategies/发布素材/发布清单.md#工程归档)

清理了旧拼镜目录中 23 份重复的无声 MP4，共 24,240,008 字节。常规渲染缓存仍有每一份原件，按[旧拼镜回执](episodes/14-chunking-strategies/liufei-paced-visuals-receipt.json)中每条 `sha256` 找到对应的 `artifact.mp4`，复制为回执中的 `name` 即可恢复。已逐项恢复核对，也从定稿的 H.264 视频包按镜头重新封装，还原了全部 23 个文件。本课另移出一份可从 `voice_timing.py` 逐字节重建的 Python 字节码。移出这些缓存后，重建的正式发布包与交付版一致。

保留了成片核验记录引用的 98 张关键帧、已通过的样片、旧开场重导所用的 v1 底片、旧紧凑版及三份蜂鸣取证录音。未跟踪的 v2 试片、逐镜录音与时轴仍供旧版工程读取。
