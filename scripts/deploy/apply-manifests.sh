#!/usr/bin/env bash
set -euo pipefail

# Apply Kubernetes manifests while keeping the images that are currently running.
#
# Usage:
#   ./scripts/deploy/apply-manifests.sh <kustomize-dir> [--allow-new]
#
# Example:
#   ./scripts/deploy/apply-manifests.sh k8s/base
#   ./scripts/deploy/apply-manifests.sh k8s/overlays/demo
#   ./scripts/deploy/apply-manifests.sh k8s/base --allow-new   # first install
#
# Manifest images use a placeholder tag. Image changes go through deploy.sh only.
# For every Deployment that already exists in the cluster, this script patches the
# rendered manifests with the container images currently running, so applying
# config changes never rolls the application back to a stale image.
#
# A Deployment that does not exist yet would start with the placeholder image and
# fail to pull. The script refuses that unless --allow-new is given; run
# deploy.sh <tag> right after the first install.
#
# Deployments managed by Argo CD (production) are refused; Argo CD applies those manifests.
#
# Options (env):
#   SKIP_CONFIRM=true          apply without the confirmation prompt
#   ALLOW_ARGOCD_MANAGED=true  emergency override for Argo CD managed Deployments

OPERATION_LOCK_FILE="${GREENHOUSE_OPERATION_LOCK_FILE:-/tmp/green-house-operation.lock}"

fail() {
  echo "[ERROR] $*" >&2
  exit 1
}

log() {
  echo
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

usage() {
  echo "Usage: $0 <kustomize-dir> [--allow-new]" >&2
  exit 1
}

TARGET_DIR=""
ALLOW_NEW=false
for arg in "$@"; do
  case "$arg" in
    --allow-new) ALLOW_NEW=true ;;
    -*) usage ;;
    *) [[ -z "$TARGET_DIR" ]] || usage; TARGET_DIR="$arg" ;;
  esac
done
[[ -n "$TARGET_DIR" ]] || usage
[[ -f "${TARGET_DIR}/kustomization.yaml" ]] || fail "kustomization.yaml not found in ${TARGET_DIR}"

command -v kubectl >/dev/null 2>&1 || fail "Command not found: kubectl"
command -v flock >/dev/null 2>&1 || fail "Command not found: flock"

exec 9>"${OPERATION_LOCK_FILE}"
flock -n 9 || fail "Another deployment or demo reset is running: ${OPERATION_LOCK_FILE}"

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "${WORK_DIR}"' EXIT

log "Context: $(kubectl config current-context)"

kubectl kustomize "${TARGET_DIR}" > "${WORK_DIR}/rendered.yaml"

mapfile -t DEPLOYMENTS < <(
  kubectl create --dry-run=client -f "${WORK_DIR}/rendered.yaml" \
    -o jsonpath='{.kind} {.metadata.namespace} {.metadata.name}{"\n"}' |
    awk '$1 == "Deployment" { print $2 " " $3 }'
)

{
  echo "apiVersion: kustomize.config.k8s.io/v1beta1"
  echo "kind: Kustomization"
  echo "resources:"
  echo "  - rendered.yaml"
  echo "patches:"
} > "${WORK_DIR}/kustomization.yaml"

MISSING=()
PRESERVED=()
for entry in "${DEPLOYMENTS[@]}"; do
  read -r namespace name <<<"$entry"
  containers="$(
    kubectl -n "$namespace" get deployment "$name" --ignore-not-found \
      -o jsonpath='{range .spec.template.spec.containers[*]}{.name}={.image}{"\n"}{end}'
  )"
  if [[ -z "$containers" ]]; then
    MISSING+=("${namespace}/${name}")
    continue
  fi
  tracking="$(
    kubectl -n "$namespace" get deployment "$name" \
      -o jsonpath='{.metadata.annotations.argocd\.argoproj\.io/tracking-id}'
  )"
  if [[ -n "$tracking" && "${ALLOW_ARGOCD_MANAGED:-false}" != true ]]; then
    fail "${namespace}/${name} is managed by Argo CD. Change k8s/overlays/prod and sync in Argo CD."
  fi

  {
    echo "  - target: {kind: Deployment, namespace: ${namespace}, name: ${name}}"
    echo "    patch: |-"
    echo "      apiVersion: apps/v1"
    echo "      kind: Deployment"
    echo "      metadata:"
    echo "        name: ${name}"
    echo "      spec:"
    echo "        template:"
    echo "          spec:"
    echo "            containers:"
    while IFS='=' read -r container image; do
      [[ -n "$container" ]] || continue
      echo "              - name: ${container}"
      echo "                image: ${image}"
      PRESERVED+=("${namespace}/${name} ${container}=${image}")
    done <<<"$containers"
  } >> "${WORK_DIR}/kustomization.yaml"
done

if [[ ${#MISSING[@]} -gt 0 && "$ALLOW_NEW" != true ]]; then
  echo "[ERROR] Deployments not found in the cluster:" >&2
  printf '  %s\n' "${MISSING[@]}" >&2
  echo "They would start with the placeholder image. For a first install, rerun with" >&2
  echo "--allow-new and then run scripts/deploy/deploy.sh <tag>." >&2
  exit 1
fi

if [[ ${#PRESERVED[@]} -eq 0 ]]; then
  echo "  []" >> "${WORK_DIR}/kustomization.yaml"
fi

kubectl kustomize "${WORK_DIR}" > "${WORK_DIR}/final.yaml"

log "Preserved images"
if [[ ${#PRESERVED[@]} -gt 0 ]]; then printf '  %s\n' "${PRESERVED[@]}"; else echo "  (none)"; fi
if [[ ${#MISSING[@]} -gt 0 ]]; then
  log "New Deployments (placeholder image until deploy.sh runs)"
  printf '  %s\n' "${MISSING[@]}"
fi

log "Diff"
set +e
kubectl diff -f "${WORK_DIR}/final.yaml"
diff_status=$?
set -e
if [[ $diff_status -eq 0 ]]; then
  log "No changes"
  exit 0
fi
if [[ $diff_status -ne 1 ]]; then
  [[ "$ALLOW_NEW" == true ]] || fail "kubectl diff failed (exit ${diff_status})"
  echo "[WARN] kubectl diff failed (exit ${diff_status}); expected when the namespace does not exist yet."
fi

if [[ "${SKIP_CONFIRM:-false}" != "true" ]]; then
  read -r -p "Apply ${TARGET_DIR}? [y/N] " answer
  case "${answer}" in
    y|Y|yes|YES) ;;
    *) echo "Cancelled."; exit 0 ;;
  esac
fi

kubectl apply -f "${WORK_DIR}/final.yaml"

if [[ ${#MISSING[@]} -gt 0 ]]; then
  log "Next: run scripts/deploy/deploy.sh <tag> to set the images of the new Deployments"
fi
log "Apply completed"
