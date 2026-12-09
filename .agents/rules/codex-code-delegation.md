---
description: "文案由当前智能体负责，代码与工程任务通过 Orca 派发给 Codex 执行并由当前智能体调度验收"
trigger: always_on
---

# 文案总控与 Codex 代码调度规范

- **角色分工边界**：
  - 当前智能体负责内容策划、全部文案撰写与审校（课程原稿、口播稿、动画脚本、发布文案、文档与提交说明）、任务拆解、Orca 调度以及最终验收。
  - 所有代码实现、实验脚本、自动化测试、视频前端/配音/渲染工程，统一通过 Orca 派发给 Codex 执行，当前智能体不直接编写业务或工程代码（除非主公本轮明确要求亲自动手）；图片与封面生图继续遵循 `image-generation-via-codex.md`。
- **Orca 派活与并行调度**：
  - 派发前先将完整任务简报（目标、输入文件指针、产出路径、禁碰目录、验收命令与是否允许 `git commit`）写入 scratch 文件，再用 `orca agent launch --agent codex --worktree id:<repoId>::<path> --prompt ... --json` 拉起新会话，或用 `orca agent send <sessionId> ... --json` 续发，并用 `orca chat rename` 命名会话便于区分。
  - 若当前处于 `/poteto-mode`，每次派发给 Codex 的首行固定注入 `Read /Users/liwangyang/.gemini/config/plugins/pstack/skills/poteto-mode/worker.md before anything else.`。
  - 互无文件交集的工程任务（例如视频渲染与封面生图）应并行拉起独立 Codex 会话，并在简报中写死路径隔离与「暂勿 `git commit`」约束。
  - 使用 `schedule` 定时唤醒配合 `orca agent show` / `orca agent read` 异步跟踪进度，禁止循环轮询。
  - 遇 Orca 重启或异常恢复时，先核查磁盘产物与存活进程（`ps`、`orca agent show`），确认子任务确实中断后再补派，避免重复执行。
- **总控终验不省略**：
  - Codex 汇报完成后，当前智能体必须独立复跑测试、门禁脚本与媒体探针，并逐张目视核对分镜末帧或封面审阅图，确认无误后再做分段本地 Git 提交（未经授权不推送）。
