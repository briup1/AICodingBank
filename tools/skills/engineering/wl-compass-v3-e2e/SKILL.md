---
name: wl-compass-v3-e2e
description: compass-platform-v3 隔离 E2E 验证——使用 v3 仓库 Makefile、e2e/、隔离 Compose 依赖、种子与外部替身验证当前提交。适用于规格验收、需求 smoke、受影响切片和全量分片，不用于 Dev 共享数据联调或已发布环境回放。
---

# Compass v3 隔离 E2E

## 适用边界

项目根目录：`/Users/ziyun/workdir/remote_project/compass-platform-v3`

```text
当前 v3 提交
   │
   ▼
Makefile + e2e/
   │
   ├─ 隔离 MySQL / MongoDB / Redis / RocketMQ
   ├─ 种子、迁移、固定时间与外部替身
   ├─ v3 backend / assist-bot / Web
   └─ Playwright / Bot 回放 / 工件
```

- 默认优先使用本 Skill 验证 v3 当前代码的行为。
- 不连接共享 Dev MySQL、MongoDB、Redis；不把 Dev 数据写入当作隔离 E2E。
- 不访问 Beta/Prod，不修改发布配置，不发送真实业务请求。
- 旧仓结果是独立证据，不能直接当作 v3 通过。
- 项目规则以 v3 `AGENTS.md`、`docs/process/development-workflow.md`、`docs/process/testing-strategy.md` 和 `e2e/README.md` 为准。

## 前置核对

1. 进入 `/Users/ziyun/workdir/remote_project/compass-platform-v3`。
2. 读取根 `AGENTS.md`、对应域/应用 `AGENTS.md`、需求 `spec.md` 和相关契约。
3. 核对当前完整提交 SHA、工作树状态、需求编号和验收标签；不切换分支、不覆盖他人改动。
4. 先确认本机 E2E 资源、端口、Docker/Colima 和运行锁状态；已有 E2E 栈优先按项目规则复用。
5. 规格先行：M/L 行为变更必须先有 `docs/requirements/.../spec.md` 和对应 E2E 场景；不以临时命令替代验收用例。

## 开发期命令

```bash
cd /Users/ziyun/workdir/remote_project/compass-platform-v3

make check
make e2e-smoke-session SPEC=<需求编号> E2E_PROJECTS="api bot agents-web"
# 栈已常驻时：
make e2e-smoke SPEC=<需求编号>
# 共享夹具、种子、替身、路由或适配器变化：
make e2e-affected
```

- `e2e-smoke-session` 负责起栈、运行 smoke、清理；`e2e-smoke` 只在栈常驻且归属明确时使用。
- 每个验收场景对应标签；本切片要求相关标签 `passed`，`failed=0`、`skipped=0`。
- 开发报告只称本切片 smoke 通过，不称全量通过。
- 命令存在不代表完整环境可运行；compose、镜像、依赖、种子或应用缺失时报告阻塞。

## 全量与补跑

```bash
make e2e-full-sharded       # 夜间/基建批分片全量
make e2e-full                # 单栈全量复核
make e2e-verify              # 校验工件与工作区一致
make e2e-reaccept BASE_RUN=<run-id>  # 仅适用符合项目规则的修复轮
```

全量、分片、远程线、VM 线和中止流程必须遵循 v3 `docs/runbooks/local-development.md`、Makefile、资源登记和栈锁规则；禁止按端口杀进程或接管不明运行。

## 证据要求

```text
需求/规格 → E2E 标签 → run-id
                     ├─ git SHA / 工作树
                     ├─ 环境绑定 / 资源登记
                     ├─ 每条用例状态
                     ├─ summary / 日志 / 截图
                     └─ 未验证项与阻塞
```

报告至少写清：做了什么、执行入口、被测 SHA、环境与绑定、passed/failed/skipped、工件路径和未覆盖项。Runner 的自然语言总结不能替代测试退出码和工件。

## 清理与停止

优先使用 v3 自带入口：

```bash
make e2e-env-down
make e2e-backend-down
make e2e-bot-down
make e2e-web-down
```

只清理本次登记且能证明归属的资源；清理失败保留登记和日志。不要停止共享 Dev 服务、其他 E2E 线或其他 Agent 的进程。

## 与其他 Compass 工具的关系

- `wl-compass-local-test`：v3 当前代码 + 已授权 Dev 共享依赖的本地进程联调。
- `tools/compass-platform-e2e`：已发布环境的 Web 回放，先核实目标环境发布版本并取得真实查询授权。
- 旧 `compass-platform`：迁移参考、历史发布核对和明确指定的兼容回归。
