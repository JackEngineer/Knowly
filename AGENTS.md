# Knowly 知识地图

Knowly 包含中文实战课，选用 WeKnora 搭建多人知识库。项目介绍和参与方式见 [README](README.md)。与用户用中文交流，称呼“主公”。

## 按任务查阅

| 要做什么 | 从哪里开始 |
| --- | --- |
| 确定课号、主题和验收目标 | [八周课程表](docs/curriculum.md#八周课程表) |
| 修改 WeKnora 界面、知识库逻辑或 Word 解析 | [源码](WeKnora/) · [本机开发说明](WeKnora/本地开发.md) · [开发环境配置](WeKnora/website-docs/06-development/01-dev-guide.md) |
| 启动标准版 WeKnora，用课程原件验证检索和引用 | [本机启动](docs/knowledge-base.md#本机启动-weknora) · [启动入口](deploy/weknora/start.py) · [首次实验](docs/knowledge-base.md#第一次实验) |
| 复跑本地关键词检索基线 | [实验命令](docs/knowledge-base.md#本地关键词检索) · [命令入口](knowledge_base/__main__.py) · [命令行测试](knowledge_base/test_cli.py) |
| 新做或续做一课，审查口播、分镜或带声样片 | 使用 [Knowly 视频制作技能](.agents/skills/knowly-video-production/SKILL.md)，按[制作与审阅顺序](docs/production.md#从实验到成片)从该课已确认的阶段继续 |
| 复现第一课实验，核对讲解或分镜 | [检索实验和实测结果](lessons/01-embedding/video-script.md) · [运行实验](README.md#从第一课开始) · [十镜审图索引](lessons/01-embedding/分镜/审图索引.md) · [定稿复盘](docs/production.md#第一课定稿复盘) |
| 修改动画、预览、导出或注册新课 | [共享 Remotion 工程](video/README.md) · [合成注册入口](video/src/index.jsx) · [第一课 OpenMotion 源文件](video/episodes/01-embedding/openmotion/) |
| 修改或验证第一课网页 | [网页目录 AGENTS.md](lessons/01-embedding/web/AGENTS.md)中的启动命令、构建与浏览器检查 |
| 单独制作或重绘课程封面、随完整审片交付七平台海报 | [Knowly 课程封面制作技能](.agents/skills/knowly-cover-production/SKILL.md) · [平台尺寸与视频号裁切](docs/publishing.md#每课商业海报) |
| 为完整审片制作七平台发布素材，补标题、正文或复验发布包 | [发布素材打包与验收](docs/publishing.md#完整审片的七平台发布素材) · [发布包更新与校验](docs/publishing.md#发布包更新与校验) |
| 整课定稿后复验并清理废稿 | [定稿后的消融实验](docs/production.md#定稿后的消融实验) |

## 按课找文件

- [lessons/](lessons/)存放各课的原稿、定稿口播、SRT、实验、分镜及 `发布素材/发布清单.md`。各课的配音、画面和时间线在 [video/episodes/](video/episodes/) 的同名目录。
- [dist/](dist/)存放审片、定稿和发布包。找某课的交付文件时，查本课的发布清单和[视频工程说明](video/README.md)中相关章节。

## Git

提交前查看状态、暂存差异和近期历史。只暂存本次任务的文件，保留已有改动。沿用中文 Conventional Commits，提交后复查状态。仅在任务授权时推送。
