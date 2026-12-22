#!/usr/bin/env bash
set -euo pipefail

# Deploy the staging environment.
#
# Usage:
#   ./scripts/staging/deploy.sh <image-tag>
#
# Reads ~/.config/green-house/staging.env (see staging.env.example); STAGING_ENV_FILE overrides it.
# Applies green-house-secret and k8s/overlays/staging, then waits for the rollout. Every run
# restarts the backend and frontend so ConfigMap and Secret changes take effect. A failed rollout
# is not rolled back: the database may already be migrated.
#
# Options (env):
#   SKIP_CONFIRM=true  apply without the confirmation prompt

NAMESPACE=green-house-staging
ROLLOUT_TIMEOUT="${ROLLOUT_TIMEOUT:-300s}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="${STAGING_ENV_FILE:-$HOME/.config/green-house/staging.env}"

fail() {
  echo "[ERROR] $*" >&2
  exit 1
}

log() {
  echo
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

[[ $# -eq 1 ]] || { echo "Usage: $0 <image-tag>" >&2; exit 1; }
TAG="$1"
[[ "$TAG" =~ ^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$ ]] || fail "Invalid image tag: ${TAG}"

for command in kubectl curl; do
  command -v "$command" >/dev/null 2>&1 || fail "Command not found: ${command}"
done

[[ -f "$ENV_FILE" ]] || fail "Not found: ${ENV_FILE} (copy scripts/staging/staging.env.example)"
# shellcheck source=/dev/null
source "$ENV_FILE"
[[ "${STAGING_HOST:-}" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || fail "STAGING_HOST is missing or invalid"
[[ -f "${STAGING_KUBECONFIG:-}" ]] || fail "STAGING_KUBECONFIG not found: ${STAGING_KUBECONFIG:-}"
[[ -f "${STAGING_SECRET_FILE:-}" ]] || fail "STAGING_SECRET_FILE not found: ${STAGING_SECRET_FILE:-}"

k() {
  kubectl --kubeconfig "$STAGING_KUBECONFIG" --namespace "$NAMESPACE" "$@"
}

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

check_access() {
  [[ "$(k auth can-i patch deployments.apps 2>/dev/null)" == yes ]] \
    || fail "The staging kubeconfig cannot deploy to ${NAMESPACE}"
  # An admin kubeconfig would also work, and would also reach production by mistake.
  [[ "$(kubectl --kubeconfig "$STAGING_KUBECONFIG" -n green-house auth can-i patch deployments.apps 2>/dev/null)" != yes ]] \
    || fail "STAGING_KUBECONFIG can change production. Use the kubeconfig limited to ${NAMESPACE}"
  k get secret ghcr-secret -o name >/dev/null \
    || fail "ghcr-secret not found in ${NAMESPACE} (private GHCR images)"
}

check_secret_file
check_access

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
k apply -f "$MANIFEST"

log "Waiting for rollout"
k rollout status statefulset/green-house-postgres --timeout="$ROLLOUT_TIMEOUT"
for deployment in green-house-backend green-house-frontend; do
  if ! k rollout status "deployment/${deployment}" --timeout="$ROLLOUT_TIMEOUT"; then
    k get pods -o wide >&2 || true
    k logs "deployment/${deployment}" --tail=40 >&2 || true
    fail "${deployment} did not become ready"
  fi
done
k get pods -o wide

log "Checking https://${STAGING_HOST}"
page="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 -L "https://${STAGING_HOST}/")" \
  || fail "HTTPS check failed. Check the DNS record and the certificate."
[[ "$page" == 200 ]] || fail "Page returned ${page}"
api="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 "https://${STAGING_HOST}/api/orchid-groups")"
[[ "$api" == 401 ]] || fail "The API must reject requests without a sign-in (expected 401, got ${api})"
log "Deployed ${TAG}"
