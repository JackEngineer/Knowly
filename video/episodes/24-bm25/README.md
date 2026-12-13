# 第 24 课《BM25》

[精密天平版](../../../dist/Knowly-第24课-BM25-精密天平版.mp4) · [动画脚本](../../../lessons/24-bm25/动画脚本.md) · [实验复算](../../../lessons/24-bm25/实验/README.md) · [审片记录](../../../lessons/24-bm25/专业审片记录.md)

本课延续第 23 课独立 Python 工程的方式。以 24 fps 逐帧计算天平的转角、砝码位置、两段原文的名次交换和逐词加分。数据从[快照](../../../lessons/24-bm25/实验/实验回读.json)和[分词文件](../../../lessons/24-bm25/实验/分词.txt)读取。字幕与品牌角标在镜头运动之后叠加。

## 重导

在装有苹方简体、宋体简体、Helvetica Neue、Python 3.12、NumPy、Pillow、OpenCV、FFmpeg、ffprobe 和 Node.js 的 Mac 上从仓库根目录运行。只读取归档录音，无需联网或凭据。

```sh
ep=video/episodes/24-bm25
tools=.agents/skills/knowly-video-production/scripts
python3 -B lessons/24-bm25/实验/replay.py
python3 -B -m unittest discover -s lessons/24-bm25/实验
python3 -B "$ep/timeline.py"
python3 -B -m unittest discover -s "$ep"
python3 -B "$tools/check-motion-sync.py" "$ep" --build-dir ../../../.knowly/prism --component film.py
python3 -B "$ep/render.py" --preview
python3 -B "$ep/render.py" --sample
python3 -B "$ep/render.py"
python3 -B "$ep/verify.py" --rendered
node "$tools/check-single-frame-glitches.mjs" .knowly/prism/Knowly-第24课-BM25-精密天平版.mp4
```

输出写入 `.knowly/prism/`。去掉验证命令的 `--rendered` 便可检查 dist 内的成片。样片从比较「回收站」单词得分开始，到关闭长度修正后揭晓第一名结束。

## 更换道具

[optics](optics) 已收录透明图层，直接重导视频无需 Blender。要修改模型，使用 Blender 5.2 的 Cycles 渲染器。各脚本默认覆盖同目录中对应的素材。逐个运行，避免并行渲染占满内存。

```sh
for part in weigh knob typeforge book; do
  blender -b --factory-startup -t 4 --python-exit-code 1 -P "video/episodes/24-bm25/optics/$part.py"
done
```

- [weigh.py](optics/weigh.py) 将支座、横梁、左右秤盘与轴帽输出为同一相机的五个图层。改相机或横梁长度时，要同步 [balance.py](balance.py) 的投影系数、支点和臂长。
- [book.py](optics/book.py) 同时输出书封和四角投影坐标。移动相机后，两者需要一起更新。[film.py](film.py) 的 `volume()` 依照四角贴印文字与图形。
- [knob.py](optics/knob.py) 的中心和半径决定刻度与指针位置。[typeforge.py](optics/typeforge.py) 独立建模四个字形，按同一像素高度输出。

## 修改镜头或配音

- [balance.py](balance.py) 按正交投影计算横梁两端，托盘保持水平。角度只表示领先方向。[stage.py](stage.py) 绘制透视网格、纸张、署名和字幕。[film.py](film.py) 用起音驱动场景，所有位置按成片帧号求值。
- [timeline.py](timeline.py) 将[口播稿](../../../lessons/24-bm25/口播稿.txt)的 57 行分别对到干声。正文为 macOS Tingting 离线审片配音，语速参数 206。朗读时将「知笺」按「知坚」发音，BM 拆为两个字母。各短语在标点处分开合成，按波形裁静音，转为 24 kHz 单声道 [FLAC](voice/source.flac)。[时标](voice/word-timings.jsonl)记录短语边界，单位秒。片头片尾直接读[刘飞 2.0 像素品牌包](../../brand/malou_pixel/README.md)。
- 更换正文时先留存原录音和完整字级时标，再按口播稿每行与标点映射到短语边界。更新声源摘要、短语时标、字幕、动画脚本和平台章节。原音轨前四句后插入 144 帧个人介绍，猜题后留出 60 帧三拍停顿，正文结束后接 240 帧片尾。复验时核对每句录音与字幕、猜题切点及品牌前后声音。
