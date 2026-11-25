# Hermes 研发小组：官方文档要点（三人组版）

> 用途：给 AICodingBank 的三人研发小组当操作手册。只保留会影响实际协作的机制、顺序和坑，省略功能介绍。
> 来源：Hermes 官方文档 Bot Mode、Profiles、Kanban、Kanban Tutorial、Git Worktrees、Delegation、Tips。
> 整理日期：2026-11-24。版本差异以官方文档为准。

## 一、先认清四个机制的边界

| 机制 | 是什么 | 适合 | 不适合 |
| --- | --- | --- | --- |
| Bot Chat | 每个 Bot 一条永久会话 | 承接长期职责、连续任务 | 当一个项目一个记录 |
| 群聊 | 2–6 个 Bot 共享一个房间 | 讨论方案、裁决分歧、分工 | 当流水线、当任务状态 |
| Kanban | 持久任务队列 + 状态机 | 跨角色、要重试、要留痕 | 简单一步就能做完的事 |
| delegation | 一次调用、一次返回的子任务 | 并行调研、独立审查 | 需要跨会话存活的工作 |

一句话：**群里决定，聊天里执行，看板里推进，子任务里并行。**

## 二、Bot 与 Profile

- Bot 就是一个 Profile，含独立 config、.env、SOUL.md、记忆、技能、会话、定时任务。
- 运行时用 `hermes -p <bot> chat` 打开同一个 Agent；Bot 的日常任务出现在 `hermes cron list`。
- Profile 隔离状态，**不隔离本机文件权限**：同一台机器上多个 Bot 共用一个系统账号。写到 SOUL 里的「只读」是行为约束，不是系统沙箱。
- 想真正隔离，只能分机器或改用容器/SSH 终端后端。
- 技能的两种做法：
  - `skills.external_dirs` 指向共享目录：所有 Bot 都看得到全部技能。
  - 每个 Profile 自己的 `skills/` 放软链接：只暴露该角色该用的技能。**推荐后者**，正文仍只有一份。
- `hermes-agent` 是内置必备技能，无法关闭。

## 三、群聊的真实规则（决定你怎么说话）

- 你发一条消息，最多触发 **三轮连续发言**；被 @ 的 Bot 回应，没 @ 则所有人都有机会；每个 Bot 简短回答或跳过，一整轮无人说话就结束。
- @ 提及在发送时才解析；给 Bot 改中文标题后，旧英文名仍然可以 @。
- 让某个成员停下：把 stop/halt/pause 放在它的 @ 旁边（`stop @bot`），句子其他地方出现这些词只是普通文本。
- 隐藏 Bot 只影响显示：@ 仍能解析，群成员关系不变，定时任务照跑。
- `@hermes` 可以把决定交回主 Bot。
- 关键理解：群聊里 **「消息发出去」不等于「任务完成」**。要结论就让对方回结论，要证据就要 path:line 或命令输出。

## 四、Kanban 的关键机制

- 任务状态：`triage → todo → ready → running → blocked / review → done`；`ready` 靠依赖满足后自动提升。
- 依赖用 parent→child 链接：父任务 done，子任务才 ready。**并行改同一仓库仍然会撞文件**，隔离靠 workspace，不靠状态机。
- workspace 三种：
  - `scratch`：临时目录，**任务完成后删除**；要留下的产物必须在完成时显式声明。
  - `dir:<绝对路径>`：已有目录，完成后保留；必须是绝对路径，相对路径会被拒绝。
  - `worktree`：git worktree，默认建在 `.worktrees/<id>/`，完成后保留；`worktree:<path>` 可指定路径。
- 派工器每 60 秒一轮：回收卡死任务、提升 ready、认领、拉起指派的 Profile。连续拉起失败达到上限会自动阻塞，不会无限重试。
- 评论线程是交接协议：worker 重跑时会读到全部评论。
- **反模式**：被父任务卡住的 worker 去建一张「补父任务缺口」的子卡，并把两者连成父子——两张卡会互相等死。正确做法是在正文里引用父任务编号，不要链接。
- 需要审 PR 的项目，用 `--completion-contract OWNER/REPO` 声明完成条件；不声明就默认只算本地完成。完成校验读的是**被指派 Profile 自己的** `gh` 登录，不是当前 shell 的。
- 看板可以按项目分板（多项目隔离），worker 看不到别的板。

## 五、成本与上下文（三人组最容易踩）

- 系统提示 + 技能索引 + 记忆 + 工具 schema 是每条消息的固定成本。技能配得越多，每个 Bot 每一轮都更贵。
- 群聊一轮里三个 Bot 都要读上下文，成本约等于三次调用。**能在 Bot Chat 里做掉的，不要放群里。**
- 切换模型会重置提示缓存，长会话里来回切最贵。需要换就新开会话。
- 长会话变慢时用 `/compress`；用 `/usage` 看消耗。
- 记忆是会话开始时的快照，本次会话里写的东西要下个会话才生效。

## 六、三人组的落地规则

| 角色 | 负责 | 关键约束 |
| --- | --- | --- |
| 主协调（default） | 定位项目、明确需求、拆包、派活、回收证据、请你决策 | 不替你做高风险授权；不自己合并发布 |
| 全栈开发 | 方案、前后端实现、数据库、本地验证 | 只在指派 worktree 里写；不自动 push/merge/发布 |
| 调研员 | 事实、现状、来源、边界 | 只读为主；区分已核实/推断/未查到 |
| 独立审查员 | 代码与方案审查、规范符合性、测试证据 | 只读；不边审边改 |

派单时给全四件事，缺一件就会来回问：

1. 目标仓库绝对路径 + 分支或 worktree
2. 需求与验收条件
3. 允许改动与禁止操作的范围
4. 交付格式（结论、证据、未覆盖项）

## 七、常见坑

- 把所有 `wl-*`、`hgj-*` 技能配给每个 Bot：成本上升、行为漂移、职责模糊。
- 用群聊当任务记录：消息滚过去就找不到状态。
- 让开发和审查在同一个会话里完成：失去独立性，自审不等于验收。
- 用 `hermes -w` 另起一套 worktree，和工作台已有的 `~/workdir/worktrees` 冲突。
- 把「报告完成」当完成：要有可核对的命令输出、diff 或测试结果。
- 在群聊里 @ 全员派活：三个一起动，容易重复劳动和互相覆盖。

## 八、上手顺序

1. 主协调接一个真实小需求，明确项目与验收条件。
2. 交给全栈开发，在指定 worktree 完成，回传 diff 与验证输出。
3. 交独立审查员只读复核，给出问题清单。
4. 你决定是否提交、合并。
5. 同一套流程跑顺 2–3 次后，再考虑接 Kanban 自动派工。
6. 最后才加定时任务（日报、巡检）。

## 参考

- Bot Mode：https://hermes-agent.nousresearch.com/docs/user-guide/bot-mode
- Profiles：https://hermes-agent.nousresearch.com/docs/user-guide/profiles
- Kanban：https://hermes-agent.nousresearch.com/docs/user-guide/features/kanban
- Kanban 教程：https://hermes-agent.nousresearch.com/docs/user-guide/features/kanban-tutorial
- Git Worktrees：https://hermes-agent.nousresearch.com/docs/user-guide/git-worktrees
- Delegation 模式：https://hermes-agent.nousresearch.com/docs/guides/delegation-patterns
- Tips：https://hermes-agent.nousresearch.com/docs/guides/tips
