# Compass 回归导航

> 当前主项目：`compass-platform-v3`（`/Users/ziyun/workdir/remote_project/compass-platform-v3`）。旧 `compass-platform` 仅作迁移参考、历史发布核对和明确指定的兼容回归。
>
> 例：“Compass 的港口标准化改完了，帮我确认该怎么回归，先不发查价。”

```text
确认 v3 需求和分支 → 读 v3 业务预期与项目规则 → 按验证目标选 E2E、页面证据或行为评估 → 对照本次 v3 版本
```

| 要回答什么 | 去哪里 | 看什么 |
| --- | --- | --- |
| 哪些港口输入应澄清、哪些能继续查价？ | 优先定位 `/Users/ziyun/workdir/remote_project/compass-platform-v3`，读 `AGENTS.md`、`docs/domains/<域>/README.md`、相关契约和 E2E。只有明确旧仓兼容问题时才进入 `/Users/ziyun/workdir/remote_project/compass-platform`。 | 需求定义预期；v3 用例、验收记录、版本与部署证据留在 v3 项目。需求编号不明确时先核实，不按关键词随便选分支。 |
| 查价 Web 页有没有发新任务、有没有展示当轮结果？ | v3 隔离代码验收使用 `wl-compass-v3-e2e` / 项目 `e2e/` / `make e2e-smoke SPEC=...`；已发布环境的真实 Web 回放使用 [Compass Web 对话 E2E](../../tools/compass-platform-e2e/README.md)。若要测运营后台、管理页或小程序，回 v3 项目找对应验收入口。 | 回读 v3 `result.json`、E2E 工件和必要截图；对照用例、环境、被测提交/发布版本和逐轮结果。旧仓结果不能直接当作 v3 通过。 |
| Agent 有没有正确澄清、选对港口、传对参数？ | 由本机项目索引定位 `langfuse_runner`，并以 v3 `assist-bot/`、`e2e/bot/`、Skill 和 system prompt 为被测来源；按 Runner 规则找用例、实验和已有证据。 | 对照用例与评估规则版本、v3 被测提交、环境和实际调用；Runner 有入口不代表已有匹配用例，行为评估也不等于 Web 通过。 |

只做回归规划或历史回读时，不启动登录、查价、Agent 或 Judge，不重跑历史轮次。最终只报告本次确认的目标分支及环境、可引用的已有证据和未覆盖项；环境、被测版本或用例不匹配的，只当历史参考。需要新跑时，再按各入口确认环境、用例和当次授权。工作台不另存日志、不另建测试账本。
