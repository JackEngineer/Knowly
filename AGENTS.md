# Knowly 项目协作指南

用中文与用户交流，称呼“主公”。本指南适用于整个仓库。根 README 面向首次到访的读者，介绍项目、入门和参与方式。课程细节放在 `docs/`。开始制作前先看[课程路线](docs/curriculum.md)和[第一课定稿复盘](docs/production.md#第一课定稿复盘)，再读目标课的口播稿和分镜。修改第一课网页时，还要读[网页目录的 AGENTS.md](lessons/01-embedding/web/AGENTS.md)。

## 课程制作

制作或续做本系列课程视频时，使用仓库技能 [$knowly-video-production](.agents/skills/knowly-video-production/SKILL.md)，从该课已确认的阶段继续。

- 初稿和每次改稿都先完整通读、润色，再送审。每课首次只提交完整口播稿，等主公明确确认讲清楚后，才开始拆镜头、写分镜表和出分镜图。[每课制作顺序](docs/production.md#从实验到成片)
- 每课放在 `lessons/` 下的独立目录中。第一课的 [video-script.md](lessons/01-embedding/video-script.md) 包含口播和实测结果，[审图索引](lessons/01-embedding/分镜/审图索引.md) 对应十个镜头。实验数字、原文和排名要能回到实验核对。
- 每课归档[课程原稿](lessons/01-embedding/课程原稿.md)、[定稿口播](lessons/01-embedding/口播稿.txt)和[中文字幕（SRT）](lessons/01-embedding/中文字幕.srt)。保留首稿原文，定稿时逐句核对口播和字幕，按成片帧率检查字幕起止时间。清理废稿时保留这三份文件。
- 从搭知识库时会遇到的具体问题切入。旁白提到哪个词、数字或段落，就把观众的视线带到那里。预测题先展示材料并留出判断时间，再揭晓结果。
- 全系列共用 `video/` 下的 Remotion 工程和 `video/package.json` 中的依赖。新增课程时，在 `video/episodes/<课程目录>/` 添加合成、镜头和素材，目录名与 `lessons/` 下的课程一致。合成统一在 `video/src/index.jsx` 注册。
- 第一课的配音、分镜原图和字幕时间线来自该课的 [OpenMotion 源文件](video/episodes/01-embedding/openmotion/)。清理废稿前先查引用，保留定稿及其制作源文件。新渲染使用独立文件名，用户确认后再替换定稿。
- 难点样片和完整成片统一通过 `$volcengine-cli` 使用刘飞 2.0 配音。
- 整课定稿且本次约定的交付物全部完成后，最后自动执行[定稿后的消融实验](docs/production.md#定稿后的消融实验)，核验后清理本课废弃文件并单独提交。

## 常用命令

下表均从仓库根目录执行。首次制作视频或视频依赖变更后，执行 `npm --prefix video ci`，后续各课沿用这次安装。Remotion 使用 Node.js、Python 3 和 FFmpeg。首次运行第一课网页时执行 `npm --prefix lessons/01-embedding/web ci`。封面脚本使用 macOS 字体和 Pillow。

| 任务 | 命令 |
| --- | --- |
| 复跑第一课检索实验（macOS） | `swift lessons/01-embedding/search.swift` |
| 预览系列动画 | `npm --prefix video run studio` |
| 重新导出第一课全片 | `npm --prefix video run render:full` |
| 导出指定合成 | `npm --prefix video run render:composition -- <合成ID> <输出路径>` |
| 导出第一课各平台封面 | `python3 lessons/01-embedding/封面设计/render.py` |
| 验证第一课网页 | `npm --prefix lessons/01-embedding/web run build && npm --prefix lessons/01-embedding/web run test:sites` |

动画改动按原声回看相关镜头，检查高亮时机、字幕与读屏时间。网页改动再用浏览器检查翻页、分镜选择和检索表格。[Remotion 环境与导出说明](video/README.md)

## 每课发布前

- 封面用主问句吸引观众，同时保留「知识库实战学习」、课号和完整课名。平台标题、简介与话题围绕同一课，文件放入各自的平台目录。[第一课发布清单](lessons/01-embedding/发布素材/发布清单.md)
- 抖音交付 3:4 竖版和 4:3 横版两张 JPG，分别排版和验图，在清单中标明比例。
- **微信视频号每课检查两种卡片。** 用最终的 1080×1440 JPG，按编辑器实际 3:4 裁切框向内量，文字左右各留至少 130 像素，上下留白参照第一课定稿。个人主页卡片缩到列表大小，确认主问句完整、页眉与课号不贴边。分享卡片带中央播放键查看，确认问句、课名和插画重点都可见。调整后重查两种效果。[逐项验收清单](docs/publishing.md#每课的视频号封面验收)
- 发布素材有修改时，同步更新发布清单和 `dist/` 中对应的发布包。打包时排除 `.DS_Store` 和缓存。用 `python3 -m zipfile -t <发布包路径>` 检查 ZIP 完整性，再逐项核对包内 MP4、封面和文案与定稿源文件一致。区分本地模拟与平台实测，在用户授权后才对外发布。

## Git 提交

提交前检查 `git status --short`、`git diff --cached --stat`、`git diff --cached` 和 `git log --oneline -10`。只暂存本次任务的文件，保留已有工作区改动。沿用中文 Conventional Commits，例如 `docs(lessons): 记录视频号封面验收规范`。按自然检查点本地提交，提交后复查状态。仅在任务已授权时推送。
