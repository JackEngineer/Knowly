# 口播驱动《动画脚本》、16:9 横屏画布与配音速查

本参考文档供 `knowly-video-production` 技能在撰写动画脚本、编写 16:9 Remotion 组件与生成刘飞 2.0 干声时按需查阅。

## 1. 口播驱动《动画脚本》、多幕焦点演进与同步门禁

口播定稿后、写动画代码前，先在 `lessons/<NN-slug>/动画脚本.md` 按每镜撰写实体演出脚本，严禁把一镜做成“一页固定排版 PPT 逐块填满”：

- **单镜多幕、有入有退（反 PPT 铁律）**：一镜超过 15 秒时，按口播转折拆成 2–4 幕（Act / Beat）。每一幕让当前核心实体占满视觉主舞台（如 3D 空间、实测赛道、源码锁），讲完即通过淡出退场、推拉缩放或形态变换把舞台交还给下一幕；绝不为了“让末帧分镜图包含整镜全部信息”而把旧卡片留在屏上挤占空间。
- **多幕关键帧连拍检查**：分镜验收改为抽取每镜各幕核心状态帧（而非仅看末帧总览），确认每幕焦点单一、文字克制、退场干净且无残影遮挡。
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

- `prepare-full.py` 切镜时，按 `word-timings.jsonl` 中每镜首尾字级时标向外保留短呼吸边界（建议 `LEAD_IN_SEC = 0.10~0.14`、`TAIL_OUT_SEC = 0.18~0.24`），裁掉时间轴预估段落间多余的空白静音；若启用紧致语速（如 `SPEED_FACTOR = 1.25`），解码时传 `-af atempo=1.25` 并将全部字级 `start/end` 同步除以 `SPEED_FACTOR`。

## 4. Three.js 真 3D 镜头确定性渲染契约（多层图 / 向量空间）

在 `video`（React 19 + Remotion 4）中制作多层结构或三维空间镜头时（参考 `video/episodes/19-hnsw-index/HnswLayers3D.jsx`）：

- **零包装层依赖**：直接使用 `video/package.json` 中的原生 `three`，不引入 `@react-three/fiber`，避免 React 19 peer 冲突与并发上下文丢失。
- **表驱动拓扑不变量**：先将层级规格（`LAYER_SPECS`）、固定种子节点集（如跨层共享同一 `(x, z)` 坐标的升降立柱）和锚点驱动分段轨迹（`SEARCH_SEGMENTS`）定义为静态表结构，摄像机位姿写为 `frame` 的纯确定性环绕/推近函数。
- **同步刷写与零闪烁**：复用模块级持久化 `THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })`（`pixelRatio = 2`），在 `useLayoutEffect` 内用 `delayRender` / `continueRender` 包裹场景更新与 `renderer.render(scene, camera)`；`render-full.mjs` 中对含 WebGL 的镜头设 `concurrency <= 3`。
- **高清 2D 投影铭牌**：所有三维层标签与命中浮标每帧通过 `THREE.Vector3.project(camera)` 换算为像素坐标，用顶层 HTML/SVG 矢量渲染，禁止依赖易发糊的 WebGL 贴图文字。
