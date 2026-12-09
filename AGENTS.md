# Knowly 知识地图

与用户用中文交流，称呼“主公”；提交信息与 PR 标题、正文均使用简体中文。项目简介见 [README](README.md)，8 周大纲见 [课程路线](docs/curriculum.md)。

- 工程与发布规则由 `scripts/lint_repo_rules.py`、`package-release-materials.py` 及 `video/lesson/test_release_materials.py` 强制检验；提交前先查 `git status` 与近期历史，仅暂存本次改动，未经授权不推送。
- 视频制作与口播审查：[Knowly 视频制作技能](.agents/skills/knowly-video-production/SKILL.md) · [制作判断指南](docs/production.md)
- 封面设计与发布判断：[Knowly 封面制作技能](.agents/skills/knowly-cover-production/SKILL.md) · [发布判断指南](docs/publishing.md)
- 知识库搭建与实验：[实验指南](docs/knowledge-base.md) · [共享视频工程](video/README.md) · [第一课网页](lessons/01-embedding/web/AGENTS.md)
- 多智能体协作分工：由 Antigravity 担任总调度、规划大脑与文案主笔，统筹整课节奏、内容与终验，通过 Orca 将具体工程与生图子任务派发给 Codex 执行；细则见 [智能体分工规范](.agents/rules/knowly-agent-roles.md)。
