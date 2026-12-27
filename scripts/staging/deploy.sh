#!/usr/bin/env bash
set -euo pipefail

# Deploy the staging environment.
#
# Usage:
#   ./scripts/staging/deploy.sh [image-tag]
#
# Without a tag it deploys the image of the current origin/develop commit. Publish it first:
#   gh workflow run publish-ghcr.yml --ref develop
#
# Reads ~/.config/green-house/staging.env (see staging.env.example); STAGING_ENV_FILE overrides it.
# Applies green-house-secret and k8s/overlays/staging, then waits for the rollout. Every run
# restarts the workloads so ConfigMap and Secret changes take effect. A failed rollout is not
# rolled back: the database may already be migrated.
#
# Options (env):
#   SKIP_CONFIRM=true  apply without the confirmation prompt

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=scripts/staging/common.sh
source "${ROOT}/scripts/staging/common.sh"

[[ $# -le 1 ]] || { echo "Usage: $0 [image-tag]" >&2; exit 1; }
if [[ $# -eq 1 ]]; then
  TAG="$1"
else
  sha="$(git -C "$ROOT" ls-remote origin refs/heads/develop | cut -c1-8)"
  [[ "$sha" =~ ^[0-9a-f]{8}$ ]] || fail "Cannot read origin/develop"
  TAG="develop-${sha}"
fi
[[ "$TAG" =~ ^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$ ]] || fail "Invalid image tag: ${TAG}"

load_config curl gh openssl
[[ "${STAGING_HOST:-}" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || fail "STAGING_HOST is missing or invalid"
[[ -f "${STAGING_SECRET_FILE:-}" ]] || fail "STAGING_SECRET_FILE not found: ${STAGING_SECRET_FILE:-}"

# value of a key in the Secret file, or empty
secret_value() {
  sed -n "s/^$1=//p" "$STAGING_SECRET_FILE" | tail -n 1
}

check_secret_file() {
  local key
  for key in DATABASE_PASSWORD ADMIN_USERNAME ADMIN_PASSWORD WORKER_USERNAME WORKER_PASSWORD; do
    [[ -n "$(secret_value "$key")" ]] || fail "${key} is empty in ${STAGING_SECRET_FILE}"
  done
  for key in ADMIN_PASSWORD WORKER_PASSWORD; do
    local value
    value="$(secret_value "$key")"
    [[ ${#value} -ge 16 ]] || fail "${key} must be at least 16 characters: it is the only barrier in front of a copy of production data"
  done
}

check_secret_file
check_access
k get secret ghcr-secret -o name >/dev/null \
  || fail "ghcr-secret not found in ${NAMESPACE} (private GHCR images)"

# The backend is stopped before its replacement starts, so a missing image would leave staging down.
for component in backend frontend ai-runtime; do
  tags="$(gh api "orgs/sjw-space/packages/container/green-house-${component}/versions?per_page=100" \
    --jq '.[].metadata.container.tags[]')" || fail "Cannot list ${component} images (gh needs the read:packages scope)"
  grep -qxF "$TAG" <<<"$tags" \
    || fail "green-house-${component}:${TAG} is not published. Run: gh workflow run publish-ghcr.yml --ref <branch>"
done

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT
MANIFEST="${WORK_DIR}/staging.yaml"

kubectl kustomize "${ROOT}/k8s/overlays/staging" |
  sed -e "s/staging-host\.invalid/${STAGING_HOST}/g" \
    -e "s/set-by-deploy-script/${TAG}/g" \
    -e "s/set-by-deploy-time/$(date -u '+%Y%m%dT%H%M%SZ')/g" >"$MANIFEST"

log "Diff"
set +e
k diff -f "$MANIFEST"
diff_status=$?
set -e
[[ $diff_status -le 1 ]] || fail "kubectl diff failed (exit ${diff_status})"

if [[ "${SKIP_CONFIRM:-false}" != true ]]; then
  read -r -p "Deploy ${TAG} to ${NAMESPACE}? [y/N] " answer
  case "$answer" in
    y | Y | yes | YES) ;;
    *) echo "Cancelled."; exit 0 ;;
  esac
fi

log "Applying"
# Server-side apply keeps the values out of the last-applied annotation.
k create secret generic green-house-secret --from-env-file="$STAGING_SECRET_FILE" \
  --dry-run=client -o yaml | k apply --server-side --force-conflicts -f -
# Shared key between the backend and the AI runtime. Nobody types it, so it only lives here.
if ! k get secret green-house-ai-secret -o name >/dev/null 2>&1; then
  k create secret generic green-house-ai-secret \
    --from-file=AI_RUNTIME_SECRET=<(printf '%s' "$(openssl rand -hex 32)")
fi
k apply -f "$MANIFEST"

log "Waiting for rollout"
k rollout status statefulset/green-house-postgres --timeout="$ROLLOUT_TIMEOUT"
wait_deployment green-house-backend
wait_deployment green-house-frontend
wait_deployment green-house-ai-runtime
k get pods -o wide

# Right after a rollout Traefik may still send a request to the pod that just stopped, which hangs.
http_status() {
  curl -sS -o /dev/null -w '%{http_code}' --max-time 5 --retry 6 --retry-delay 2 --retry-all-errors "$@"
}

log "Checking https://${STAGING_HOST}"
page="$(http_status -L "https://${STAGING_HOST}/")" \
  || fail "HTTPS check failed. Check the DNS record and the certificate."
[[ "$page" == 200 ]] || fail "Page returned ${page}"
api="$(http_status "https://${STAGING_HOST}/api/orchid-groups")" || fail "The API did not respond"
[[ "$api" == 401 ]] || fail "The API must reject requests without a sign-in (expected 401, got ${api})"
k exec deployment/green-house-ai-runtime -- ./node_modules/.bin/codex login status >/dev/null 2>&1 \
  || echo "[WARN] The AI runtime has no Codex login: photo reading does not work. See docs/07-deployment.md"
log "Deployed ${TAG}"
