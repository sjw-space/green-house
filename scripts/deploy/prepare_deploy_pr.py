#!/usr/bin/env python3
"""Point the production overlay at a release tag and write the deploy PR body.

Run from a checkout of main with tags fetched:

    python3 scripts/deploy/prepare_deploy_pr.py <tag> <body-file>

Prints ``changed`` when the overlay was updated, ``skip`` when the tag is not
newer than the deployed one. With GITHUB_OUTPUT set, also writes
``changed=true|false`` and ``previous=<tag>`` there.
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

OVERLAY = "k8s/overlays/prod/kustomization.yaml"
TAG_PATTERN = re.compile(r"^v\d{4}\.\d{2}\.\d{2}(\.\d+)?$")
NEW_TAG_PATTERN = re.compile(r"^([ \t]+newTag:[ \t]*)(\S+)[ \t]*$", re.MULTILINE)
APP_URL = "https://green-house.sjw-project.site"

MIGRATION_PATHS = ["backend/src/main/resources/db/migration"]
MANIFEST_PATHS = ["k8s/base", "k8s/overlays/prod"]
ENDPOINTS_PATHS = ["k8s/base/postgres-host-service.yaml"]
# 호스트 릴리스(`git archive`)에 들어가는 경로와 systemd 설치 파일. 데모 갱신은 호스트의 backend로
# Flyway validate와 orchid ledger 검증을 실행하므로 backend 변경도 호스트 릴리스 갱신 대상이다.
HOST_PATHS = [
    ".dockerignore",
    "backend",
    "deploy",
    "scripts/demo",
    "scripts/backup-with-photos.sh",
    "scripts/backup_environment.py",
    "scripts/photo_backup_manifest.py",
]
MAX_LISTED_FILES = 15


class DeployPrError(Exception):
    pass


def version_key(tag: str) -> tuple[int, ...]:
    if not TAG_PATTERN.match(tag):
        raise DeployPrError(f"not a release tag: {tag}")
    return tuple(int(part) for part in tag[1:].split("."))


def git(repo: Path, *args: str, check: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(["git", *args], cwd=repo, check=check, text=True, capture_output=True)


def tag_exists(repo: Path, tag: str) -> bool:
    return git(repo, "rev-parse", "-q", "--verify", f"refs/tags/{tag}^{{commit}}", check=False).returncode == 0


def deployed_tag(overlay_text: str) -> str:
    tags = {match.group(2) for match in NEW_TAG_PATTERN.finditer(overlay_text)}
    if len(tags) != 1:
        raise DeployPrError(f"expected one image tag in {OVERLAY}, found {sorted(tags)}")
    return tags.pop()


def changed_files(repo: Path, previous: str, tag: str, paths: list[str]) -> list[str]:
    result = git(repo, "diff", "--name-only", f"{previous}..{tag}", "--", *paths)
    files = [line for line in result.stdout.splitlines() if line]
    # Deploy commits only bump image tags in the overlay; that is not a manifest change.
    if OVERLAY in files and not overlay_changed_beyond_tags(repo, previous, tag):
        files.remove(OVERLAY)
    return files


def overlay_changed_beyond_tags(repo: Path, previous: str, tag: str) -> bool:
    diff = git(repo, "diff", "-U0", f"{previous}..{tag}", "--", OVERLAY).stdout
    for line in diff.splitlines():
        if line.startswith(("+++", "---")) or not line.startswith(("+", "-")):
            continue
        if not NEW_TAG_PATTERN.match(line[1:]):
            return True
    return False


def file_list(files: list[str]) -> str:
    shown = [f"  - `{name}`" for name in files[:MAX_LISTED_FILES]]
    if len(files) > MAX_LISTED_FILES:
        shown.append(f"  - 외 {len(files) - MAX_LISTED_FILES}개")
    return "\n".join(shown)


def build_body(repo: Path, previous: str, tag: str, compare_base_url: str | None) -> str:
    lines = [f"운영 이미지 3종(backend·frontend·ai-runtime)을 `{tag}`로 변경한다.", ""]
    can_compare = tag_exists(repo, previous)
    if can_compare and compare_base_url:
        lines.append(f"이전 배포 `{previous}` → `{tag}` ([변경 비교]({compare_base_url}/compare/{previous}...{tag}))")
    else:
        lines.append(f"이전 배포 `{previous}` → `{tag}`")
    lines += [
        "",
        "머지한 뒤 Argo CD `green-house-prod`에서 diff를 확인하고 수동 Sync한다. "
        "절차는 `docs/07-deployment.md`의 `버전과 릴리스`를 따른다.",
        "",
        "### Sync 전 확인",
        "",
    ]

    if not can_compare:
        lines += [
            f"- [ ] ⚠️ 이전 배포 tag `{previous}`를 찾지 못해 변경 범위를 판정하지 못했다. "
            "migration·매니페스트·호스트 파일 변경을 직접 확인한다.",
        ]
    else:
        checks = [
            (
                MIGRATION_PATHS,
                "⚠️ DB migration 변경: Sync 전 운영 백업 성공과 데모 리프레시 유휴 상태를 확인한다. "
                "이전 이미지로 단순 rollback하지 않는다.",
            ),
            (MANIFEST_PATHS, "매니페스트 변경: Argo CD diff에서 설정 변경을 확인한다."),
            (
                ENDPOINTS_PATHS,
                "host PostgreSQL Service·Endpoints 변경: Endpoints는 Argo CD 관리 대상이 아니므로 "
                "`kubectl apply -f k8s/base/postgres-host-service.yaml`로 적용한다.",
            ),
            (HOST_PATHS, "호스트 예약 작업 파일 변경: `호스트 예약 작업 배포` 절차로 호스트 릴리스를 갱신한다."),
        ]
        found = False
        for paths, message in checks:
            files = changed_files(repo, previous, tag, paths)
            if files:
                found = True
                lines += [f"- [ ] {message}", file_list(files)]
        if not found:
            lines.append("- migration·매니페스트·호스트 파일 변경 없음")

    lines += [
        "",
        "### Sync 후 확인",
        "",
        "- [ ] Argo CD `Synced`·`Healthy`",
        f"- [ ] {APP_URL} 접속과 로그인",
        "- [ ] 데모 반영이 필요하면 `데모 환경` 절차(DB 리프레시 후 같은 tag 배포)",
    ]
    return "\n".join(lines) + "\n"


def prepare(repo: Path, tag: str, compare_base_url: str | None = None) -> tuple[bool, str, str]:
    """Return (changed, previous tag, PR body). Writes the overlay when changed."""
    new_key = version_key(tag)
    if not tag_exists(repo, tag):
        raise DeployPrError(f"tag not found: {tag}")
    if git(repo, "merge-base", "--is-ancestor", tag, "HEAD", check=False).returncode != 0:
        raise DeployPrError(f"tag {tag} is not on the checked out branch")

    overlay_path = repo / OVERLAY
    text = overlay_path.read_text(encoding="utf-8")
    previous = deployed_tag(text)
    if TAG_PATTERN.match(previous) and version_key(previous) >= new_key:
        return False, previous, ""

    updated = NEW_TAG_PATTERN.sub(lambda m: f"{m.group(1)}{tag}", text)
    # Earlier deploy PRs dropped the final newline; restore it.
    overlay_path.write_text(updated if updated.endswith("\n") else updated + "\n", encoding="utf-8")
    return True, previous, build_body(repo, previous, tag, compare_base_url)


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(f"Usage: {argv[0]} <tag> <body-file>", file=sys.stderr)
        return 2
    tag, body_file = argv[1], Path(argv[2])
    server, repository = os.environ.get("GITHUB_SERVER_URL"), os.environ.get("GITHUB_REPOSITORY")
    compare_base_url = f"{server}/{repository}" if server and repository else None
    try:
        changed, previous, body = prepare(Path.cwd(), tag, compare_base_url)
    except DeployPrError as error:
        print(f"[ERROR] {error}", file=sys.stderr)
        return 1

    if changed:
        body_file.write_text(body, encoding="utf-8")
    print("changed" if changed else f"skip: deployed {previous} is not older than {tag}")
    output = os.environ.get("GITHUB_OUTPUT")
    if output:
        with open(output, "a", encoding="utf-8") as handle:
            handle.write(f"changed={'true' if changed else 'false'}\nprevious={previous}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
