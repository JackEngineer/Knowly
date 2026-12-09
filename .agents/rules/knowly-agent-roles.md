---
description: "Knowly 多智能体协作分工：Codex 负责总调度与全部工程实现，Antigravity 专注文案撰写与审校"
trigger: always_on
---

# Knowly 智能体分工与 Orca 调度规范

- **角色分工边界**：
  - **Codex（总调度与工程主程）**：负责整课任务拆解、推进节奏、Orca 调度，以及全部工程实现（实验代码与数据库实测、单元测试、Seed Audio 配音、Remotion 动画与成片渲染、封面生图与导出、全仓规则校验、素材打包与本地 Git 提交）。
  - **Antigravity（文案专员）**：专注全部文本内容撰写与审校，包括课程原稿（`课程原稿.md`）、口播稿（`口播稿.txt`）、口播驱动动画脚本（`动画脚本.md`）、置顶评论（`置顶评论-直接复制.txt`）、七平台发布文案（标题/正文/话题/章节简介）与 `发布清单.md`；不主动承担工程调度或业务代码编写（除非主公本轮明确指定）。
- **Codex 通过 Orca 派活给 Antigravity 的方式**：
  - Codex 先跑通实验并落盘真实 `实验回读.json`，再将输入指针（实验回读路径、参考规范、需产出的文案路径与禁碰目录）写入任务简报，通过 `orca agent launch --agent antigravity --worktree id:<repoId>::<path> --prompt ... --json` 或 `orca agent send <sessionId> ... --json` 派发给 Antigravity 撰写初稿文案。
  - Codex 完成配音与成片渲染拿到精确各镜起止秒数后，再续发给 Antigravity 补齐带精确章节时码的 B 站简介、YouTube 说明与 `发布清单.md`。
  - 若当前处于 `/poteto-mode`，每次派发首行固定注入 `Read /Users/liwangyang/.gemini/config/plugins/pstack/skills/poteto-mode/worker.md before anything else.`；派发后用 `orca agent show` / `orca agent read` 或 `orca agent wait` 异步收回结果，不阻塞轮询。
- **入口纠偏（若主公从 Antigravity 发起整课任务）**：
  - 若主公直接在 Antigravity 对话中要求启动整课或工程流水线，Antigravity 不应自己充当工程总控，应优先通过 Orca 将总调度移交（handoff）给当前工作区的 Codex 会话，或向主公确认本轮仅由 Antigravity 承接文案部分。
