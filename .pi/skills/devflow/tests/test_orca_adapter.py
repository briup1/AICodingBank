import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "scripts/workflow_state.py"


class OrcaAdapterTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.state = self.root / "artifacts/test/workflow-state.json"

    def cli(self, *args, ok=True):
        result = subprocess.run(
            [sys.executable, str(SCRIPT), *map(str, args)],
            capture_output=True, text=True,
        )
        self.assertEqual(ok, result.returncode == 0, result.stdout + result.stderr)
        return result.stdout if ok else result.stderr

    def init(self, adapter, **kwargs):
        return self.cli("init", "--project-root", self.root, "--slug", "test",
                        "--size", "medium", "--mode", "manual", "--host-adapter", adapter, **kwargs)

    def legacy_state(self, status):
        # Construct a pre-upgrade audit fixture; no runtime dispatch occurs.
        self.init("orca")
        artifacts = self.state.parent
        reports = {
            "01-requirement/requirement-report.md": """# 需求报告\n## 目标与背景\nOrca replaces Pi dispatch while DevFlow keeps gates.\n## 范围\nState registration and migration.\n## 排除项\nNo business changes.\n## 决策与理由\nUse supervised Orca workers.\n## 验收标准\nMigration preserves artifacts.\n## 假设与证据\nState machine tests.\n## 未决问题\nNone.\n""",
            "02-design/tech-design.md": """# Technical design\n## 背景与目标\nKeep stage semantics.\n## 证据与约束\nExisting Pi state is immutable history.\n## 方案\nUse Orca.\n## 影响范围\nDevFlow adapter only.\n## 风险与对策\nUnknown dispatch is blocked.\n## 回滚方案\nRestore the state backup.\n""",
            "02-design/execution-plan.md": """# Execution plan\n## 目标与完成定义\nA valid migrated state.\n## 上下文与范围\nOnly workflow metadata.\n## 执行任务\nRegister Orca.\n## 验证与验收\nRun unit tests.\n## 风险、恢复与回滚\nKeep backup.\n""",
        }
        for relative, content in reports.items():
            path = artifacts / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content)
        data = json.loads(self.state.read_text())
        data.update(host_adapter="pi", current_stage="DESIGN", next_stage="DESIGN")
        data["stages"]["REQUIREMENT"].update(status="completed", artifacts=["01-requirement/requirement-report.md"])
        data["stages"]["DESIGN"].update(
            status=status, retry_count=1, executor_id="old-mission",
            executor_role="devflow-architect", executor_type="dynamic",
            dispatch_tool="subagent", executor_topology="spawn",
        )
        data["events"].append({"event": "stage_failed", "stage": "DESIGN"})
        self.state.write_text(json.dumps(data))
        return data

    def test_orca_registration_and_requirement_gate(self):
        self.init("orca")
        cli = self.cli
        cli("prepare", "--state", self.state, "--stage", "REQUIREMENT")
        cli("start", "--state", self.state, "--stage", "REQUIREMENT")
        report = self.state.parent / "01-requirement/requirement-report.md"
        import re
        report.write_text(re.sub(r"\{\{[^{}]+\}\}", "Orca 派发与 DevFlow 阶段审批分离，核对执行者登记和当前状态。", report.read_text()))
        cli("finish", "--state", self.state, "--stage", "REQUIREMENT", "--result", "completed")
        self.assertIn("approval required", cli("prepare", "--state", self.state, "--stage", "DESIGN", ok=False))
        cli("approve", "--state", self.state, "--stage", "REQUIREMENT", "--user-confirmed")
        cli("prepare", "--state", self.state, "--stage", "DESIGN")
        action = json.loads(cli("resume", "--state", self.state))
        self.assertEqual(("spawn-and-assign", "orca", "orca-pi-worker"),
                         (action["action"], action["dispatch_tool"], action["executor_type"]))
        args = ("assign", "--state", self.state, "--stage", "DESIGN", "--role", "devflow-architect",
                "--executor-type", "orca-pi-worker", "--executor-id", "test-dispatch")
        self.assertIn("require --dispatch-tool orca", cli(*args, "--dispatch-tool", "subagent", ok=False))
        cli(*args, "--dispatch-tool", "orca")
        cli("start", "--state", self.state, "--stage", "DESIGN")
        self.assertEqual("test-dispatch", json.loads(cli("resume", "--state", self.state))["executor_id"])
        cli("validate", "--state", self.state)

    def test_new_legacy_flow_is_refused(self):
        self.assertIn("--host-adapter orca", self.init("pi", ok=False))
        self.assertFalse(self.state.exists())

    def test_confirmed_failed_legacy_attempt_can_migrate_without_reset(self):
        old = self.legacy_state("failed")
        args = ("migrate-pi-to-orca", "--state", self.state)
        self.assertIn("--previous-executors-settled", self.cli(*args, ok=False))
        self.cli(*args, "--previous-executors-settled")
        data = json.loads(self.state.read_text())
        self.assertEqual("orca", data["host_adapter"])
        self.assertEqual(old["stages"]["REQUIREMENT"], data["stages"]["REQUIREMENT"])
        self.assertEqual(old["events"], data["events"][:-1])
        self.assertEqual("old-mission", data["events"][-1]["retired_assignments"][0]["executor_id"])
        self.assertEqual(1, data["stages"]["DESIGN"]["retry_count"])
        self.assertIsNone(data["stages"]["DESIGN"]["executor_id"])
        self.assertEqual("prepare", json.loads(self.cli("resume", "--state", self.state))["action"])

    def test_migration_refuses_live_or_completed_isolated_stage(self):
        for status in ("in_progress", "completed"):
            with self.subTest(status=status):
                if self.state.exists():
                    import shutil
                    shutil.rmtree(self.state.parent)
                self.legacy_state(status)
                before = self.state.read_bytes()
                self.assertIn("in-progress or completed", self.cli(
                    "migrate-pi-to-orca", "--state", self.state,
                    "--previous-executors-settled", ok=False))
                self.assertEqual(before, self.state.read_bytes())


if __name__ == "__main__":
    unittest.main()
