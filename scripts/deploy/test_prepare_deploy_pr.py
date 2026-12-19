from __future__ import annotations

from pathlib import Path
import subprocess
import tempfile
import unittest

from prepare_deploy_pr import OVERLAY, DeployPrError, prepare, version_key

OVERLAY_TEMPLATE = """resources:
  - ../../base
images:
  - name: ghcr.io/sjw-space/green-house-backend
    newTag: {tag}
  - name: ghcr.io/sjw-space/green-house-frontend
    newTag: {tag}
  - name: ghcr.io/sjw-space/green-house-ai-runtime
    newTag: {tag}
"""


class PrepareDeployPrTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.repo = Path(self._tmp.name)
        self.git("init", "-q", "-b", "main")
        self.git("config", "user.email", "test@example.com")
        self.git("config", "user.name", "test")
        self.write(OVERLAY, OVERLAY_TEMPLATE.format(tag="v2026.12.14"))
        self.write("frontend/README.md", "app\n")
        self.commit_and_tag("v2026.12.14")

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def git(self, *args: str) -> str:
        return subprocess.run(["git", *args], cwd=self.repo, check=True, text=True, capture_output=True).stdout

    def write(self, path: str, text: str) -> None:
        target = self.repo / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")

    def commit_and_tag(self, tag: str | None = None) -> None:
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "change")
        if tag:
            self.git("tag", "-a", tag, "-m", tag)

    def deploy_commit(self, tag: str) -> None:
        """Simulate the merged deploy PR on main."""
        changed, _, _ = prepare(self.repo, tag)
        self.assertTrue(changed)
        self.commit_and_tag()

    def overlay(self) -> str:
        return (self.repo / OVERLAY).read_text(encoding="utf-8")

    def test_version_key_orders_same_day_releases(self) -> None:
        self.assertLess(version_key("v2026.12.14"), version_key("v2026.12.14.1"))
        self.assertLess(version_key("v2026.12.14.2"), version_key("v2026.12.14.10"))
        with self.assertRaises(DeployPrError):
            version_key("v2026.12.14-rc1")

    def test_updates_all_image_tags_without_flagging_previous_deploy_commit(self) -> None:
        self.write("frontend/README.md", "app v2\n")
        self.commit_and_tag("v2026.12.14.1")
        self.deploy_commit("v2026.12.14.1")
        self.write("frontend/README.md", "app v3\n")
        self.commit_and_tag("v2026.12.15")

        changed, previous, body = prepare(self.repo, "v2026.12.15", "https://github.com/o/r")

        self.assertTrue(changed)
        self.assertEqual("v2026.12.14.1", previous)
        self.assertEqual(3, self.overlay().count("newTag: v2026.12.15"))
        self.assertEqual(OVERLAY_TEMPLATE.format(tag="v2026.12.15"), self.overlay())
        self.assertIn("compare/v2026.12.14.1...v2026.12.15", body)
        self.assertIn("migration·매니페스트·호스트 파일 변경 없음", body)

    def test_restores_missing_final_newline(self) -> None:
        self.write(OVERLAY, OVERLAY_TEMPLATE.format(tag="v2026.12.14").rstrip("\n"))
        self.commit_and_tag("v2026.12.15")

        prepare(self.repo, "v2026.12.15")

        self.assertEqual(OVERLAY_TEMPLATE.format(tag="v2026.12.15"), self.overlay())

    def test_flags_migration_manifest_endpoint_and_host_changes(self) -> None:
        self.write("backend/src/main/resources/db/migration/V99__x.sql", "select 1;\n")
        self.write("k8s/base/postgres-host-service.yaml", "kind: Service\n")
        self.write("deploy/systemd/green-house-backup.service", "[Unit]\n")
        self.write(OVERLAY, self.overlay() + "patches: []\n")
        self.commit_and_tag("v2026.12.15")

        _, _, body = prepare(self.repo, "v2026.12.15")

        self.assertIn("⚠️ DB migration 변경", body)
        self.assertIn("`backend/src/main/resources/db/migration/V99__x.sql`", body)
        self.assertIn("매니페스트 변경", body)
        self.assertIn(f"`{OVERLAY}`", body)
        self.assertIn("host PostgreSQL Service·Endpoints 변경", body)
        self.assertIn("호스트 예약 작업 파일 변경", body)
        self.assertNotIn("변경 없음", body)

    def test_flags_host_release_for_backend_only_change(self) -> None:
        self.write("backend/src/main/resources/db/migration/V99__x.sql", "select 1;\n")
        self.commit_and_tag("v2026.12.15")

        _, _, body = prepare(self.repo, "v2026.12.15")

        self.assertIn("⚠️ DB migration 변경", body)
        self.assertIn("호스트 예약 작업 파일 변경", body)

    def test_skips_tag_that_is_not_newer(self) -> None:
        self.write("frontend/README.md", "app v2\n")
        self.commit_and_tag("v2026.12.15")
        self.deploy_commit("v2026.12.15")
        before = self.overlay()

        for tag in ("v2026.12.15", "v2026.12.14"):
            changed, previous, _ = prepare(self.repo, tag)
            self.assertFalse(changed)
            self.assertEqual("v2026.12.15", previous)
        self.assertEqual(before, self.overlay())

    def test_rejects_tag_outside_checked_out_branch(self) -> None:
        self.git("switch", "-q", "-c", "side")
        self.write("frontend/README.md", "side\n")
        self.commit_and_tag("v2026.12.15")
        self.git("switch", "-q", "main")

        with self.assertRaises(DeployPrError):
            prepare(self.repo, "v2026.12.15")

    def test_unknown_previous_tag_requires_manual_review(self) -> None:
        self.write(OVERLAY, OVERLAY_TEMPLATE.format(tag="v2026.12.01"))
        self.commit_and_tag("v2026.12.15")

        changed, _, body = prepare(self.repo, "v2026.12.15", "https://github.com/o/r")

        self.assertTrue(changed)
        self.assertIn("변경 범위를 판정하지 못했다", body)
        self.assertNotIn("compare/", body)

    def test_rejects_mixed_image_tags(self) -> None:
        self.write(OVERLAY, OVERLAY_TEMPLATE.format(tag="v2026.12.14").replace("v2026.12.14", "v2026.12.13", 1))
        self.commit_and_tag("v2026.12.15")

        with self.assertRaises(DeployPrError):
            prepare(self.repo, "v2026.12.15")


if __name__ == "__main__":
    unittest.main()
