# 第 23 课《Top-K 检索》

[观看定稿](../../../dist/Knowly-第23课-TopK检索-刘飞2.0-完整版.mp4) · [中文字幕](../../../lessons/23-top-k-retrieval/中文字幕-完整审片.srt) · [审片记录](../../../lessons/23-top-k-retrieval/专业审片记录.md)

本课保留机械纸带、弱动黑色网格、翻牌课名和[像素品牌](../../brand/malou_pixel/README.md)。个人介绍、正文和片尾均使用刘飞 2.0。定稿仅改名为「完整版」，画面和音频保持原样。

## 从干净目录复验

在 macOS 上使用 Python 3.12、Pillow、NumPy、OpenCV、SoundFile、FFmpeg、ffprobe、Node.js 及苹方简体、Avenir Next、Avenir Next Condensed。从仓库根目录运行，无需在线配音或旧版缓存。

```sh
ep=video/episodes/23-top-k-retrieval/press
tools=.agents/skills/knowly-video-production/scripts
python3 -B "$ep/proof.py"
python3 -B "$ep/audio.py"
python3 -B -m unittest discover -s "$ep"
python3 -B -m unittest discover -s video/brand/malou_pixel
python3 -B "$tools/check-motion-sync.py" "$ep" --build-dir ../../../../.knowly/press-liufei --component film.py
python3 -B "$ep/verify.py"
node "$tools/check-single-frame-glitches.mjs" "dist/Knowly-第23课-TopK检索-刘飞2.0-完整版.mp4"
```

## 重导与修改

完成上述音频准备后，按需运行下列命令。候选视频、审片对照图、时间轴和混音均写入 `.knowly/press-liufei/`，不会覆盖 `dist/` 里的定稿。

```sh
python3 -B "$ep/assemble.py" --preview
python3 -B "$ep/assemble.py"
python3 -B "$ep/verify.py" --rendered
```

- 正文干声见 `press/liufei/source.flac`。保留服务时标 `word-timings.jsonl`，按波形校准后的 `cuts.json` 列出起始帧、原声起止毫秒和台词。重录后须复核剪辑表、气口和干声校验值。
- 正文 46 句。第 344 帧插入 144 帧片头，第 4,194 帧切入 240 帧片尾。问候用第 7 课归档录音。片尾原始录音与字级时标见 `video/brand/malou_pixel/liufei/source/`，已对齐的首尾人声为上一级的两份 WAV。
- 仅在重做片尾人声时用原始录音。按 0–2370、2380–4410、4410 毫秒至结尾切三句，用 FFmpeg 的 `atempo` 分别取 0.83、0.91、0.89，转至 48 kHz。每句开头 10 毫秒、结尾 20 毫秒用正弦平方淡入淡出。以片尾画面为零点，三句依次在 1.16、4.83、7.41 秒进入，`outro.wav` 自片尾第 1 秒起播放。
- 画面见 `press/film.py`，角标、课名和字幕见 `press/signature.py`。复核 00:16 与 02:56 附近的手臂、鼠标和遮挡。缩小检查票面小数点、原文与否定词。
- 定稿沿用已审画面流。重导会重新编码，以字幕、动作、画面与音轨检查为准。改动时长后同步更新课程字幕、章节和发布包。
