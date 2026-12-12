# 第 23 课 · Top-K 检索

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
