# 换问法后排名如何变化

第 01 课 303 至 319 秒的 Remotion 竖屏节选。沿用原始旁白、四句字幕和分镜里的离线笔记本插画。画面按两轮实测余弦距离排序，红线追踪资料 B。

在本目录执行以下命令，需要 Node.js 和 FFmpeg。

```sh
npm ci
npm run studio
npm run render
```

在 macOS 上使用已经安装的 Chrome 渲染，可执行：

```sh
npm run render -- --browser-executable="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
```

预览和渲染都会从相邻 OpenMotion 工程提取素材。排名数据和字幕节奏位于 src/RankingChange.jsx，输出为仓库 dist 目录内的 Remotion 版 MP4。独立成片与原节选均为 1080×1920、24 fps、384 帧。
