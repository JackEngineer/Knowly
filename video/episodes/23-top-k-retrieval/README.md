# 第 23 课 · 像素品牌与机械翻牌

主版本由自由创作版《被剪掉的 30 个字》v3（953afdb5a）移入，配合[品牌工程](../../brand/malou_pixel/README.md)和本课实测。原镜头保留机械动作和跟拍，新加 42–44 句模拟漏收。前四句后插入 6 秒品牌片头，正文结束接 10 秒片尾。分句锚点只计正文，assemble.py 负责将字幕映射到含品牌片的总时间轴。

由 [品牌画面](../../brand/malou_pixel/artwork.py) 和 [品牌声音](../../brand/malou_pixel/sound.py) 直接生成首尾与动水印，沿用《野心编程》原始头像序列。个人介绍和片尾使用刘飞 2.0，婷婷配音只供重导旧版。课程侧负责纸带转场、机械翻牌、课号和字幕。独立品牌包不含这些课程元素。[审片记录](../../../lessons/23-top-k-retrieval/专业审片记录.md) 列出回看点与终检范围。

## 刘飞 2.0 配音版

使用 macOS、Python 3.12、Pillow、NumPy、OpenCV、SoundFile、FFmpeg 及系统字体苹方简体、Avenir Next 和 Avenir Next Condensed。从仓库根目录运行。已有本课 v3 原片时，给 `assemble.py --liufei` 追加 `--reuse-v3`，校验画面母版和字幕后直接复制视频流。

```sh
ep=video/episodes/23-top-k-retrieval/press
python3 -B "$ep/audio.py" --liufei
python3 -B -m unittest discover -s "$ep" -p test_dub.py
python3 -B .agents/skills/knowly-video-production/scripts/check-motion-sync.py "$ep" --build-dir ../../../../.knowly/press-liufei --component film.py
python3 -B "$ep/assemble.py" --liufei
python3 -B "$ep/verify.py" --liufei
node .agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs dist/*23*刘飞2.0-含个人介绍.mp4
```

开场问候和片尾三句都读取 `video/brand/malou_pixel/liufei/`。开场来自第 7 课归档的刘飞 2.0 问候。成片从 15.583 秒开始与该录音核对。

正文原始干声存放在 `press/liufei/source.flac`，解码后与服务返回的 24 kHz 单声道 PCM 一致。重导只读本地文件，不消耗配音额度。`word-timings.jsonl` 保留服务端时标，句首有偏移，剪辑以波形复核后的 `cuts.json` 为准。每行依次为正文起始帧、原声起止毫秒和字幕。换稿或重录后复核剪辑表、字间停顿及干声校验值。

`.knowly/press-liufei/narration.wav` 是未加拟音的 46 句正文，48 kHz 单声道，时长 168.75 秒。放进全片时从第 344 帧切开，在两段之间插入 144 帧片头，末尾接 240 帧片尾。课号、字幕及正文时间轴沿用 v3。

## 重导 v3 临时配音版

此路径使用 macOS Tingting，缓存保存在 `.knowly/press`。

```sh
ep=video/episodes/23-top-k-retrieval/press
python3 -B -m unittest discover -s video/brand/malou_pixel
python3 -B "$ep/proof.py"
python3 -B "$ep/voice.py"
python3 -B "$ep/audio.py"
python3 -B .agents/skills/knowly-video-production/scripts/check-motion-sync.py "$ep" --build-dir ../../../../.knowly/press --component film.py
(cd "$ep" && python3 -B -m unittest test_grid test_signature)
python3 -B "$ep/assemble.py" --preview
python3 -B "$ep/assemble.py"
python3 -B "$ep/verify.py"
node .agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs dist/*23*像素品牌版-v3.mp4
```

检查 .knowly/press/preview.jpg、intro.jpg、outro.jpg 后再出整片。新录音会改变时长，复核分句、动效和章节后将 .knowly/press/署名版.srt 同步至课程目录的中文字幕-完整审片.srt，再做终验。脚本仅以句首对齐，未生成逐字时标。只更换某些句子时，可向 voice.py 传入从 1 开始的句号。

### 字体与排版复查

- 在 `press/film.py` 按字族和字重匹配苹方简体。正文在浅色纸带上用中黑或中粗，避免叠加描边。编号用常宽数字，票面保留三位小数。个人署名使用独立绘制的像素字标。
- `press/signature.py` 统一控制 50 条字幕。1080p 字号 63，色带高 112 像素。修改后先跑 `test_signature`，再用 `verify.py` 检查全片角标和字幕区。
- 将导出帧缩至 480 和 640 像素宽，检查相似度小数点、54 至 56 号原文、字符尺标签和双行结果。连看 00:24、00:57、02:36 附近的画面，确认票面和指针经过时没有挡字。

## 保留的 39 句浅色初版

独立横屏版。原文与向量取自第 13、22 课。复算使用 Python 3.12，配音使用 macOS 的 Tingting、NumPy 和 FFmpeg。渲染使用 video 锁文件对应的依赖与 Google Chrome，可用 KNOWLY_CHROME 指定浏览器。

从仓库根目录运行以下命令。录音以去除首尾静音后的每句音频为单位，时间轴和字幕按 30 fps 取整。没有字级时间戳。修改讲稿或语速后需复核片内动作、倒计时及发布文案中的章节时间。

```sh
lesson=lessons/23-top-k-retrieval
episode=video/episodes/23-top-k-retrieval
python3 "$lesson/实验/replay.py"
python3 -B -m unittest discover -s "$lesson/实验"
python3 "$episode/prepare.py"
python3 -B "$episode/verify.py"
python3 .agents/skills/knowly-video-production/scripts/check-motion-sync.py "$episode"
node "$episode/render-full.mjs" --stills
node "$episode/render-full.mjs"
```

分句录音、整轨及画面缓存位于 .knowly，抽帧写入 .knowly/frames。审片写入 dist。渲染完成后检查闪烁。平台发布包独立生成，不包含视频。
