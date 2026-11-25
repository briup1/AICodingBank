# 能力与工具

Skill 本体已按主要用途迁入 [skills](skills/README.md)，名称、验证状态、方法正文和 Pack 配套资料保留。具体路径由根 skills.yaml / skills-lock.json 核实，CATALOG.md 提供能力摘要。

| 类型 | 入口 | 负责什么 |
| --- | --- | --- |
| Skill | [分类与迁移说明](skills/README.md) | 可按需加载的方法与操作能力 |
| 执行配置 | [execution-profiles](execution-profiles/README.md) | Agent、模型和升级条件，尚未配置 |
| 工具接入 | [integrations](integrations/README.md) | 共用 CLI/MCP 接入说明指针 |
| Compass Dev 本地联调 | [wl-compass-local-test](skills/engineering/wl-compass-local-test/SKILL.md) | v3 当前代码 + 已授权 Dev 共享依赖；可能真实写入，不替代 E2E/发布验收 |
| Compass v3 隔离 E2E | [wl-compass-v3-e2e](skills/engineering/wl-compass-v3-e2e/SKILL.md) | v3 当前提交 + 隔离 Compose/种子/替身；规格 smoke、受影响切片与全量 |
| Compass 已发布环境回归 | [compass-platform-e2e](compass-platform-e2e/README.md) | dev/beta/prod 已发布版本 Web 回放；真实查询需当次授权 |
| 共用程序 | [scripts](scripts/README.md) | 真正跨能力共用的程序 |
| 通用格式 | [templates](templates/README.md) | 真正共用的交接格式 |

最佳实践记录单独放在 [实践案例](../实践案例/README.md)，它能记录技术、内容等问题，不强行归为工具的一部分。岗位只引用能力；Skill 专用脚本、模板、参考资料随包，不拆散。

仓库内旧 Skill 兼容路径已退役；现行正文与宿主链接的区别见[技能维护说明](skills/README.md)。
