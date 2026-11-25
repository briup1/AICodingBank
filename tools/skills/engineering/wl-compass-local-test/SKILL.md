---
name: wl-compass-local-test
description: compass-platform-v3 Dev 本地进程联调——启动 v3 本地后端、Web、Bot，连接已授权的 Dev 数据与外部依赖。只用于验证当前代码的 Dev 联调，不替代隔离 E2E 或 Beta/Prod 验收。触发词：compass 本地联调、Dev 本地跑、dev 数据本地跑、把改动连 Dev 测、起 v3 后端/Bot。
---

# Compass v3 Dev 本地进程联调

## 适用边界

当前主项目：`/Users/ziyun/workdir/remote_project/compass-platform-v3`。

本 Skill 只处理：

```text
v3 当前工作树代码
  ├─ make dev-backend
  ├─ make dev-web APP=<app>
  └─ make dev-bot
          │
          ▼
已获授权的 Dev MySQL / MongoDB / Redis / 外部服务
```

- 默认不启动本机 MySQL、MongoDB、Redis；复用 Dev 依赖。
- Dev 依赖可能共享、可能产生真实业务写入或消耗配额；启动和发送业务请求都需要当次授权。
- 本地通过只能证明本地代码 + Dev 依赖链路，不得报告为 Beta/Prod 已验收。
- 旧仓 `/Users/ziyun/workdir/remote_project/compass-platform` 不作为默认开发入口；旧仓兼容回归另行说明后执行。
- 若目标是隔离依赖、可重建数据、确定性行为验证，使用 `wl-compass-v3-e2e`，不要使用本 Skill。

## 开始前核对

1. 进入 `/Users/ziyun/workdir/remote_project/compass-platform-v3`，读取根 `AGENTS.md`、`docs/runbooks/local-development.md` 和相关单元 `AGENTS.md`。
2. 核对当前分支、提交、工作区已有改动和目标应用；不切换分支、不覆盖他人改动。
3. 只允许本机一套 Compass 本地环境。先检查已有进程、端口、工作目录和版本；已有可用环境优先复用。
4. 需要另起版本、另起 Bot 或另起 Web 时，先说明新增实例、端口、原因和清理时机，取得本次特殊批准后再启动。
5. 核对 Dev 依赖、账号、数据写入范围和问句授权；没有授权时只做静态检查，不登录、不发业务请求。

## v3 命令入口

```bash
cd /Users/ziyun/workdir/remote_project/compass-platform-v3

# 工具链/依赖已具备时
make dev-backend                 # backend/app，profile=local，默认端口以项目配置为准
make dev-web APP=agents-web     # 也可 client-web / admin-web / agents-mp
make dev-bot                    # assist-bot，默认 8010，需本机 .env.dev
```

- 具体端口、配置和依赖以 v3 `Makefile` 与 `docs/runbooks/local-development.md` 为准，不套用旧仓的 18080、18081、9967 或 `.env.wl-local`。
- `dev` / `beta` profile 用于部署环境并连接对应 Nacos；本机不要擅自改公司 namespace 或复制真实环境配置。
- 需要判断服务是否可用时，检查项目定义的 health/readiness 和实际提交版本；健康检查不等于业务链路通过。
- Bot 启动后按 `assist-bot/AGENTS.md` 核对 `/health`、MCP 工具发现和日志，不把“进程启动”报告成对话验证通过。

## 联调顺序

```text
工作树/规则核对
      ↓
服务与 Dev 依赖 readiness
      ↓
只读协议/鉴权检查
      ↓
最小业务请求
      ↓
核对响应、任务状态、消息/页面和实际写入范围
      ↓
保留证据并停止本次启动的进程
```

- 真实登录、查价、创建会话、导出和写业务数据均须明确当次授权。
- 不读取、复制或回显密码、Token、Cookie；凭据只经项目既有受控登录或运行时配置传递。
- 不直接改 Dev 数据，不运行清洗、回填、删除或跨库同步；需要改数据时回到项目迁移/业务流程并重新确认授权。
- 不访问 Prod；不修改 Beta/Prod 配置；不停止共享服务。

## 验证与产物

v3 行为测试的正式机制是仓库内 E2E。联调只报告实际执行的最小检查：

- 记录工作树、完整提交 SHA、服务版本、目标环境、账号身份摘要、请求范围和时间。
- 记录命令退出码、health/readiness、实际响应、任务终态和必要截图/日志路径。
- Agent 声称的结果不能替代 HTTP 响应、任务状态或测试进程退出码。
- 过程日志和产物落在本机受控目录，不进仓库、不上传外部服务。

## 停止条件与清理

遇到以下任一情况立即停止业务动作并报告：Dev 依赖不可达、身份不明、权限不足、端口归属不明、已有环境属于其他任务、目标版本无法确认、请求可能超出授权范围。

只停止本次启动且能证明归属的进程；不按端口盲杀，不清理他人日志、容器、数据库或共享 MQ。清理失败保留 PID、端口、工作目录和日志证据。

## 不适用场景

- 需要隔离 MySQL/MongoDB/Redis/RocketMQ、固定种子或录制替身：使用 `wl-compass-v3-e2e`。
- 需要已发布 Dev/Beta/Prod Web 真实回放：使用 `tools/compass-platform-e2e`，先核实发布版本并取得当次授权。
- 需要旧仓行为对照：明确指定旧仓后，按旧仓自身 `AGENTS.md` 和历史流程执行，不把结果当作 v3 证据。
