# shellcheck shell=bash
# Shared by the staging scripts: configuration, access checks and logging. Source it.

NAMESPACE=green-house-staging
ROLLOUT_TIMEOUT="${ROLLOUT_TIMEOUT:-300s}"
ENV_FILE="${STAGING_ENV_FILE:-$HOME/.config/green-house/staging.env}"

fail() {
  echo "[ERROR] $*" >&2
  exit 1
}

log() {
  echo
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

k() {
  kubectl --kubeconfig "$STAGING_KUBECONFIG" --namespace "$NAMESPACE" "$@"
}

load_config() {
  local command
  for command in kubectl "$@"; do
    command -v "$command" >/dev/null 2>&1 || fail "Command not found: ${command}"
  done
  [[ -f "$ENV_FILE" ]] || fail "Not found: ${ENV_FILE} (copy scripts/staging/staging.env.example)"
  # shellcheck source=/dev/null
  source "$ENV_FILE"
  [[ -f "${STAGING_KUBECONFIG:-}" ]] || fail "STAGING_KUBECONFIG not found: ${STAGING_KUBECONFIG:-}"
}

check_access() {
  [[ "$(k auth can-i patch deployments.apps 2>/dev/null)" == yes ]] \
    || fail "The staging kubeconfig cannot deploy to ${NAMESPACE}"
  # An admin kubeconfig would also work, and would also reach production by mistake.
  [[ "$(kubectl --kubeconfig "$STAGING_KUBECONFIG" -n green-house auth can-i patch deployments.apps 2>/dev/null)" != yes ]] \
    || fail "STAGING_KUBECONFIG can change production. Use the kubeconfig limited to ${NAMESPACE}"
}

# Not rolled back on failure: the database may already be migrated.
wait_deployment() {
  k rollout status "deployment/$1" --timeout="$ROLLOUT_TIMEOUT" && return 0
  k get pods -o wide >&2 || true
  k logs "deployment/$1" --tail=40 >&2 || true
  fail "$1 did not become ready"
}
