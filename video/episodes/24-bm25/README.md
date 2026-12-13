# 第 24 课《BM25》

[刘飞 2.0 审片](../../../dist/Knowly-第24课-BM25-精密天平版-刘飞2.0.mp4) · [动画脚本](../../../lessons/24-bm25/动画脚本.md) · [实验复算](../../../lessons/24-bm25/实验/README.md) · [审片记录](../../../lessons/24-bm25/专业审片记录.md)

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
python3 -B "$tools/check-motion-sync.py" "$ep" --build-dir ../../../.knowly/24-liufei --component film.py
python3 -B "$ep/render.py" --preview
python3 -B "$ep/render.py" --sample
python3 -B "$ep/render.py"
python3 -B "$ep/verify.py" --rendered
node "$tools/check-single-frame-glitches.mjs" .knowly/24-liufei/Knowly-第24课-BM25-精密天平版-刘飞2.0.mp4
```

输出写入 `.knowly/24-liufei/`。去掉验证命令的 `--rendered` 便可检查 dist 内的成片。样片从比较「回收站」单词得分开始，到关闭长度修正后揭晓第一名结束。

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
- [timeline.py](timeline.py) 载入 24 kHz 单声道[原始干声](liufei/source.flac)。正文与第 23 课同用 `doubao-seed-tts-2.0` 的 `zh_male_liufei_uranus_bigtts`，保留原速。片头和片尾沿用[刘飞 2.0 像素品牌包](../../brand/malou_pixel/README.md)。旧版 `voice/` 的婷婷录音未参与新混音。
- [服务字级时标](liufei/word-timings.jsonl)保留 66 条原始分段，按换行还原[口播稿](../../../lessons/24-bm25/口播稿.txt)的 57 句。[剪辑表](liufei/source.json)记下 115 个短语的边界。每句 `onset_ms` 是在原声上测得的起音毫秒数。首个 `startTime` 提前 75 毫秒保留辅音，最后一个 `endTime` 留出 100 毫秒收音。中间边界按波形定位，单位为秒。剪辑只切句间空隙，每句首尾各渐变 10 毫秒。
- 第 302 帧接 144 帧问候，第 3,527 帧起留 60 帧三拍倒计时，第 4,473 帧接 240 帧片尾。正文统一提高 0.5 dB，音效与片头片尾按独立轨道混合。
- 换声时保留原录音与服务字级时标，逐句复核起音、尾音和停顿。同步更新录音摘要、剪辑表、字幕、动画脚本和平台章节，再检查两段品牌衔接与成片响度。
