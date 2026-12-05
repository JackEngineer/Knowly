# 用同一份镜头设计出分镜和视频

口播确认后，用这一入口制作资料卡、原文对照与按旁白揭晓的镜头。一张镜头设计表决定纸卡排版、图片和出现顺序。分镜、样片与全片都使用同一个 Remotion 组件。需要放大图中某个字符、录屏操作或定制运动轨迹时，继续使用[本课独立合成](../README.md#添加下一课)。

以下命令均在仓库根目录执行。先安装现有的视频工程依赖。需要本机 Chrome、FFmpeg 和 ffprobe。本机 Chrome 放在其他目录时，用 `KNOWLY_CHROME` 指定浏览器可执行文件。

## 根据确认稿拆镜

下面以第 12 课为例。先把通过的口播稿按镜头分段，段与段之间空一行。用自己的实际路径运行：

```sh
node video/lesson/cli.mjs init 12 lessons/12-data-cleaning/口播稿.txt video/episodes/12-data-cleaning/story.json
```

命令按每段创建一个镜头，已存在的设计文件会受到保护。打开 `story.json`，填写小节 `section`、标题 `heading` 和一至三张 `cards`。每张卡片填短标签 `label`、正文 `text` 和出现时刻 `at`。图片 `image` 可选，填写相对于设计文件的本地 PNG 或 JPEG 路径。口播从原稿读取。

需要放大实拍原文时，本镜只放一张有图卡片，并设置 `imageLayout: "wide"`。截图在上，解释文字在下。先裁到要读的区域，再从导出的竖屏分镜核对块号、切口和原句。

配音前，`at` 可写将来时间线中的事件名，例如 `"question"` 和 `"reveal"`。工具按卡片顺序排出审阅帧。默认截取所有卡片入场后的画面。要检查揭晓前的状态，用 `boardFrame` 指定前一张卡片的事件或具体帧。参考[第十一课 12 镜设计](examples/ocr-story.json)。

以下导出命令可直接用第十一课的真实资料复验。它们把工作文件写到本地缓存目录。第一条生成每镜 PNG 和一份带完整口播、卡片文字与图片的 Markdown 审阅稿。

```sh
node video/lesson/cli.mjs boards video/lesson/examples/ocr-story.json .cache/ocr-boards
```

## 从已审分镜做带声样片

先选最难讲清楚的一段，把其中一镜设为设计文件的 `gridOrigin`。这镜的起点固定透视网格的位置，即使先配样片、后补前几镜，已审区间也能使用同样的背景。做多个单独配音的样片时，每个局部时间线都需要包含该起点，或改用已定时的全课配置截取区间。

分镜通过后，沿用课程配音流程制作这一段的刘飞 2.0 音轨、词级时标和揭晓校正。用一个小配置引用设计文件、连续的 `shotIds`、样片 `audio` 和 `timing`。音轨与时间线路径相对于这个配置。时间线含有多条轨道时用 `timing.track` 选择。[样片配置](examples/ocr-sample.json) · [原始样片时标](../episodes/11-ocr-text-recognition/timing.json)

```sh
node video/lesson/cli.mjs sample video/lesson/examples/ocr-sample.json .cache/ocr-sample --shots 4,5,6,7
```

新课还没有现成时间线时，把已确认的录音按 `01.mp3`、`01.json` 等镜号存放。JSON 使用现有刘飞配音流程保存的原稿、音色、音频摘要和逐词时标。把 `cards[].at` 写成旁白里唯一的词组，或在 `shot.anchors` 中把事件名指向原词。用 `pauseFrames` 在该镜尾部留出作答时间。运行下面的命令，在新的目录中一次生成 WAV、字幕时标和可直接导出的配置：

```sh
python3 video/lesson/prepare_voice.py video/lesson/examples/ocr-story.json video/episodes/11-ocr-text-recognition/voice .cache/ocr-voice-v1 --shots 4,5,6,7
node video/lesson/cli.mjs sample .cache/ocr-voice-v1/lesson.json .cache/ocr-voice-check --shots 4,5,6,7
```

先试听答案词和否定词的实际起音。`calibration.starts` 可用录音内的秒数校正词组，`calibration.sha256` 绑定这次听审的录音。更换录音后需重新核对。已定稿课程优先用获审的时间线，自动断句可在新课样片阶段调整。

成品含带声 MP4 和从样片零点起算的 SRT。确认预测题的作答停顿、揭晓时机和读屏节奏。工具在配音前只出分镜，不会调用配音服务或标记任何阶段已通过。

## 导出全片与局部改稿

样片通过后，准备完整音轨和全课时间线。全片配置引用同一份设计，省略 `shotIds`。工具核对镜号、连续帧数、字幕原文及音轨时长。卡片在事件起音帧以完整字色出现，背景沿用同一网格起点。[全片配置](examples/ocr.json) · [实际全片时标](../episodes/11-ocr-text-recognition/full-timing.json)

```sh
node video/lesson/cli.mjs render video/lesson/examples/ocr.json .cache/ocr-film
node video/lesson/cli.mjs boards video/lesson/examples/ocr.json .cache/ocr-check --shots 11
```

修改一镜的卡片或图片后，重跑同一命令。相同输入会复用经过校验的逐镜视频。改变镜长会影响相邻镜头的网格相位，相应镜头会重新渲染。浏览器临时无响应或单镜出现闪烁时，该镜最多尝试三次。拼接后会检查闪烁、声画时长、帧数和编码。镜头、音轨和导出环境相同时，工具校验缓存的完整 MP4 摘要后直接复用。完整的 48 kHz AAC 音轨符合时间线时直接复制音频流；按区间裁切的配音重新编码。

缓存默认在 `video/.cache/lesson-render/`，可用 `KNOWLY_RENDER_CACHE` 单独指定。隔离复验用 `--fresh` 强制重导。每次导出把画面和配套文稿一起放入按内容命名的版本目录。原样重导会返回同一版本，改稿会生成新版本。

## 衡量整课用时

从开始验证本课问题计时，到主公确认完整 MP4 停表。每次送审和收到反馈时记下时间，分别统计制作操作、机器导出、等候审阅和总历时。发布包另计。比较同类课程时，保留课长、镜数、配音与审阅轮数。上面命令报告的是本次导出耗时与命中镜数；只有经过同样审阅的新课才能用于判断整课是否达到 100 倍。

用第十一课数据复跑同规格基准时，指定一个全新目录。基准会生成冷导、无改动重导、单镜改稿和独立样片，再逐包核验。

```sh
python3 video/lesson/benchmark.py .cache/ocr-benchmark-01
```

### 第十一课本机实测

以第十一课的原稿、定稿配音和时标做了 12 镜资料卡演练，1080×1920，30 fps，共 6,534 帧。计时从启动导出命令到进程退出，包含 MP4 和 SRT 写入与临时文件清理。机器为 Apple M4、16 GB 内存。使用 Node 24.22.2、Remotion 4.0.543 和 FFmpeg 8.1.2。

| 操作 | 耗时 | 相对全量导出 |
| --- | ---: | ---: |
| 强制重导全部 12 镜，一次 | 629.37 秒 | 1 倍 |
| 修改第一镜的卡片标签，一次 | 51.48 秒 | 12.2 倍 |
| 原样再导出，五次中位数 | 2.26 秒 | 278.9 倍 |

五次原样重导的范围为 2.215 至 4.237 秒。每次校验缓存摘要后复用已检查的成片。改第一镜时重新渲染 320 帧，其余 6,214 帧的视频包和时间戳相同。全片的 10,211 个 AAC 包与输入音轨一致。独立样片的 2,031 帧在全片对应区间逐包一致。实际导出包含 117 条字幕。

另用第 4–7 镜的四份已存录音重建音轨和时标。五次的中位数为 0.249 秒，范围 0.231 至 0.274 秒。生成的 67.7 秒 PCM 与本课原样片的编码前音轨逐样本一致。

本次没有重新选题、写口播或组织人工审阅。表中的倍数只量化这个示例的机器导出。模板画面是工具演练版本，原课定稿见原发布清单。
