#!/usr/bin/env bash
# Prints a bcrypt hash for AUTH_ACCOUNTS (docs/features/authentication.md).
# The password is read without echo and never appears in arguments or shell history.
set -Eeuo pipefail

command -v docker >/dev/null 2>&1 || { echo "docker가 필요합니다." >&2; exit 1; }

read -rsp "비밀번호: " password
echo >&2
read -rsp "비밀번호 확인: " confirm
echo >&2
if [[ "$password" != "$confirm" ]]; then
  echo "비밀번호가 일치하지 않습니다." >&2
  exit 1
fi
if (( ${#password} < 8 )); then
  echo "비밀번호는 8자 이상이어야 합니다." >&2
  exit 1
fi

printf '%s' "$password" |
  docker run --rm -i httpd:2.4-alpine htpasswd -niBC 12 "" |
  tr -d ':\n'
echo
