# Orca 监督派发适配器（Pi worker）

DevFlow 管阶段、产物和审批；Orca 管 worker 派发、消息和回收。使用 Orca 原生 `pi` Agent ID；CLI 帮助中的其他 Agent ID 不是 Pi 的别名。不使用 `pi-subagents`、`orca-cli` 的无监督交接或本地 CLI 直起 Agent 代替。

## 启动与派发

1. 加载 `orchestration` Skill。按该 Skill 选择本次 Orca CLI，运行版本匹配的 `skills get orchestration`，再查 `status --json`。确认运行时及协调者身份；需要显式 caller 时，使用 Orca 返回并已核对归属的 handle，不借用其他终端。无法证明身份、工作区或可用性就停止派发，不降级、不猜命令。
2. 新隔离流程用 `--execution-mode isolated --host-adapter orca`。已有旧 Pi 流程先看[旧状态兼容](../pi/adapter.md)。阶段门禁仍由 DevFlow 决定，不能由 Orca 消息批准。REQUIREMENT、SUMMARY 由协调者执行；可选 KNOWLEDGE 按原门禁执行。
3. 第一次需要派发时按 Orca 指南 `run-create`，在任务产物目录本地记录实际 Orca Run ID；后续用 `run-use` 恢复同一个 Run。不要把它写成 DevFlow 的 `run_id`，也不要凭 slug 重建。核对 `path:<PROJECT_ROOT>` 指向确切的项目工作区，协调者与项目根不一致时也不得使用 `current`。无需另建 worktree 或重跑项目 setup；同一工作区同时只派一个写入者。
4. 执行 `prepare --emit-prompt` 后，将完整阶段提示作为 Orca task spec，附上可写范围以及“先用注入的 Orca `ask` 等待 DevFlow 登记和 start，收到批准才开始”。用 `orchestration worker-start --spec <完整提示> --worktree path:<PROJECT_ROOT> --agent pi --task-title <角色：具体任务> --json`，按当前 CLI 指南传入 Run 和 caller。每一阶段使用新 worker，不复用旧阶段终端。需要检索助手时也用 Orca，只给只读范围和 `build_helper_prompt.py` 生成的提示，不另开实施权限。
5. 从成功回执保存 Run、Task、Dispatch ID（以及返回的 worker handle），其中 **Dispatch ID** 是 DevFlow 的 `executor_id`。阶段用 `assign --executor-type orca-pi-worker --dispatch-tool orca --executor-id <dispatch_id>` 登记后 `start`，再用 `orchestration reply` 解除 worker 的等待；检索助手用同样的参数执行 `helper` 登记。禁止用终端名、Task ID 或旧 Mission ID代替 Dispatch ID。协调端登记失败时不要让 worker 开工，保留回执按 Orca 指南处理。

## 收件、完成与恢复

- 按 Orca 指南用 `orchestration check --wait` 处理收件箱。只接受当前 Run、Task、Dispatch 相符的 `worker_done`；worker 按注入指令先收信、运行阶段自检、再报告 outcome 和实际产物。进度、空等、终端状态、文件存在都不能替代完成回执。
- 协调者核验报告和产物后才调用 DevFlow `finish`。先处理整个 Delivery 和已结算 worker 的去留决定，再按指南确认收件；按 `worker-release` 清理已结算资源，不关不明终端。用户要求先审设计时，到设计产物后停下，不派 IMPLEMENT。
- 恢复时先运行 DevFlow `resume`，再用保存的 ID 恢复 Orca Run/Dispatch；已派但还未登记时，按已有回执完成登记，不重复启动。丢失回执或结果不明时按 `recovery-and-cleanup` 指南查明原尝试，不能因超时、无新消息或 `unverifiable` 当作失败或另派写入者。确认失败/停止后才按指南重试；已有 Orca Task 用 `--task` 和 `--retry-of`，拿到新 Dispatch ID 后登记。记录每次的实际结果，不把等待或未知写成通过。
