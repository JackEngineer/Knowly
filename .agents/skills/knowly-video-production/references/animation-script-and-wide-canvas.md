# 口播驱动《动画脚本》、16:9 横屏画布与配音速查

本参考文档供 `knowly-video-production` 技能在撰写动画脚本、编写 16:9 Remotion 组件与生成刘飞 2.0 干声时按需查阅。

## 1. 口播驱动《动画脚本》与同步门禁

口播定稿后、写动画代码前，先在 `lessons/<NN-slug>/动画脚本.md` 按每镜撰写实体演出脚本，不以静态分镜卡片淡入代替演出：

- **实体优先**：从口播提取动词、比喻、对比与数值转折，优先映射为可连续驱动的物理实体（机械旋钮、模拟指针仪表、粒子漏斗、雷达波纹、扫描探头、多层透视图），而非整块文字卡片。
- **三列节拍表模板**：

| 触发秒 | 锚词 | 实体动作演出 |
| --- | --- | --- |
| `17.30s` | 而 ef_search 就是你手里的旋钮 | 中央浮现机械旋钮与左右双仪表 |
| `20.80s` | 往小拧更快但更容易漏 | 旋钮逆时针旋至 `10`，耗时滑绿、召回掉红警 |

- **必过同步门禁**（渲染全片前运行，必须 0 告警通过）：

```sh
python3 -B .agents/skills/knowly-video-production/scripts/check-motion-sync.py video/episodes/<NN-slug>
```

门禁硬约束：非思考倒计时期间任意相邻动作间隔 `<= 6.0s`；`animation-events.json` 中所有事件键 100% 在组件中被消费；首锚点晚于 `0.6s` 的镜头禁止未豁免的 `springProgress(frame, 0, ...)` 硬抢跑。

## 2. `LessonPaperWide`（16:9 横屏画布）接入防呆

- **字幕属性名**：传 `caption`（不要传 `subtitle`，否则底部字幕带空白）。
- **安全舞台容器**：`LessonPaperWide` 直接在 `1920×1080` 画布下渲染 `children`。所有镜头组件外层必须包固定安全框，严禁直接对未包裹组件写 `height: '100%'`（会遮盖顶部标题栏与纸张边框）：

```jsx
<LessonPaperWide ... caption={subtitle}>
  <div style={{position: 'absolute', left: 88, top: 198, width: 1744, height: 682}}>
    <ShotComponent frame={frame} fps={fps} shot={shotMeta} events={events} />
  </div>
</LessonPaperWide>
```

- **双仪表色向核对**：半圆仪表盘色区必须匹配指标语义（如耗时越低越绿、召回率越高越绿），导出前须目视检查末帧总览与核心动作帧。

## 3. Seed Audio 1.5（刘飞 2.0）分批配音与裁切速查

- 提交前将口播中的直角引号 `「」` 转为中文双引号 `“”`（画面字幕保留 `「」`），防止字级时标产生 `☃` 占位符。
- 输出目录参数为 `--save-to`（不是 `--output-dir`），有效命令骨架：

```sh
arkcli +gen --modality audio \
  --model ep-20261207151738-hv652 \
  --speaker zh_male_liufei_uranus_bigtts \
  --output-format wav --sample-rate 24000 \
  --include subtitles.jsonl \
  --save-to <out_dir> \
  --watermark=false --timeout 5m --format json "<prompt>"
```

- `prepare-full.py` 切镜时，按 `word-timings.jsonl` 中每镜首尾字级时标向外保留短呼吸边界（建议 `LEAD_IN_SEC = 0.14`、`TAIL_OUT_SEC = 0.24`），裁掉时间轴预估段落间多余的空白静音，保证节奏紧致。
