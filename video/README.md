# 知识库实战学习 · 视频工程

全系列共用一个 Remotion Studio（首次运行 `npm --prefix video ci`，预览运行 `npm --prefix video run studio`）。

## 复用吗喽小李的个人品牌

[复古像素品牌包](brand/malou_pixel/README.md)提供刘飞 2.0 配音的横竖版片头、片尾、两秒短标、透明动水印和分轨。用 `python3 -B video/brand/malou_pixel/export.py --output dist/吗喽小李-复古像素品牌包-刘飞2.0 --bundle` 导出含原始素材与源码的独立包。课号和课程字幕在各课单独叠加。

## 添加新课规范

1. 在 `video/episodes/<课程目录>/` 放置该课镜头、音频及 `compositions.jsx` 导出合成组件。
2. 仅在共享入口 [index.jsx](src/index.jsx) 统一导入并注册课程合成；`video/src/` 其余文件及非 `*entry.jsx` 组件文件禁止调用 `registerRoot()`（由 `scripts/lint_repo_rules.py` 强制检查）。
3. 导出与校验脚手架详见[同源镜头选择](lesson/README.md)；历史单课导出日志与重导母版提交请查阅对应课程 `发布素材/发布清单.md` 或 Git 提交 `fee5256`。

> 渲染导出的硬性边界（`node --check` 语法、非入口禁止 `registerRoot`、无单帧闪烁、时标不含 `☃`、48 kHz AAC 规范）以代码脚本与 `scripts/lint_repo_rules.py` 为准。
