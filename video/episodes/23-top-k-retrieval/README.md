# 第 23 课 · 机械翻牌与字体清晰版

主版本由自由创作版《被剪掉的 30 个字》v3（953afdb5a）移入，配合[品牌工程](../../brand/malou-b2/README.md)和本课实测。原镜头保留机械动作和跟拍，新加 42–44 句模拟漏收。前四句后插入 6 秒品牌片头，正文结束接 10 秒片尾。分句锚点只计正文，assemble.py 负责将字幕映射到含品牌片的总时间轴。

署名版沿用 B2 的个人原声、像素动图与字体，首尾画面由 [三维终端](../../brand/atelier/computer.py) 和 [翻牌与署名](press/signature.py) 合成。[审片记录](../../../lessons/23-top-k-retrieval/专业审片记录.md) 列出回看点与终检范围。

使用 macOS、Blender 5.2、Tingting、Python 3.12、Pillow、NumPy、OpenCV、SoundFile、FFmpeg 及系统字体苹方简体、Avenir Next 和 Avenir Next Condensed。先按品牌工程说明生成横屏文件，作为片头、片尾的音源。在仓库根目录执行以下命令。

```sh
ep=video/episodes/23-top-k-retrieval/press
blender -b -t 6 --factory-startup --python-exit-code 1 --python video/brand/atelier/computer.py
python3 -B "$ep/proof.py"
python3 -B "$ep/voice.py"
python3 -B "$ep/audio.py"
python3 -B .agents/skills/knowly-video-production/scripts/check-motion-sync.py "$ep" --build-dir ../../../../.knowly/press --component film.py
(cd "$ep" && python3 -B -m unittest test_grid test_signature)
python3 -B "$ep/assemble.py" --preview
python3 -B "$ep/assemble.py"
python3 -B "$ep/verify.py"
node .agents/skills/knowly-video-production/scripts/check-single-frame-glitches.mjs dist/*23*机械翻牌-字体清晰版.mp4
```

Blender 默认使用 CPU，输出 48 帧到 .knowly/atelier/final。仅改字幕、翻牌、署名或声音时可以复用这些帧。

检查 .knowly/press/preview.jpg、intro.jpg、outro.jpg 后再出整片。新录音会改变时长，复核分句、动效和章节后将 .knowly/press/署名版.srt 同步至课程目录的中文字幕-完整审片.srt，再做终验。脚本仅以句首对齐，未生成逐字时标。只更换某些句子时，可向 voice.py 传入从 1 开始的句号。

### 字体与排版复查

- 在 `press/film.py` 按字族和字重匹配苹方简体。正文在浅色纸带上用中黑或中粗，避免叠加描边。编号用常宽数字，票面保留三位小数。立体署名仍用站酷快乐体。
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
