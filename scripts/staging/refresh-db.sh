#!/usr/bin/env bash
set -euo pipefail

# Replace the staging database with the latest production backup and copy the slip photos.
#
# Usage:
#   ./scripts/staging/refresh-db.sh
#
# The dump is streamed from the backup directory into the staging PostgreSQL pod and never
# written to disk on the way. Production is only read.
#
# 1. Restore into greenhouse_next while staging keeps running. A failed restore changes nothing.
# 2. Delete the push subscriptions copied from production, so no real device is notified.
# 3. Stop the backend and swap: greenhouse -> greenhouse_prev, greenhouse_next -> greenhouse.
# 4. Start the backend. Flyway applies the migrations production does not have yet.
# 5. Copy the test devices' push subscriptions back from greenhouse_prev, then drop it.
#
# 6. Copy the production slip photos into the staging volume (STAGING_PHOTOS_DIR, empty: skip).
#
# If step 4 fails, greenhouse_prev stays and the next run takes the subscriptions from it.
#
# Options (env):
#   SKIP_CONFIRM=true  run without the confirmation prompt

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=scripts/staging/common.sh
source "${ROOT}/scripts/staging/common.sh"

POD=green-house-postgres-0
DB=greenhouse
NEXT=greenhouse_next
PREV=greenhouse_prev
PHOTOS_ROOT=/var/lib/greenhouse/slip-photos
SUBSCRIPTION_COLUMNS="username, role, endpoint, p256dh, auth, created_at, updated_at"
LOCK_FILE="${STAGING_REFRESH_LOCK_FILE:-/tmp/green-house-staging-refresh.lock}"

[[ $# -eq 0 ]] || { echo "Usage: $0" >&2; exit 1; }
load_config gzip flock
[[ "${STAGING_BACKUP_DIR:-}" =~ ^/[A-Za-z0-9._/-]+$ ]] || fail "STAGING_BACKUP_DIR must be an absolute path"
[[ "${STAGING_PHOTOS_DIR:-}" =~ ^(/[A-Za-z0-9._/-]+)?$ ]] || fail "STAGING_PHOTOS_DIR must be an absolute path or empty"

exec 9>"$LOCK_FILE"
flock -n 9 || fail "Another staging refresh is running: ${LOCK_FILE}"

on_backup_host() {
  if [[ -n "${STAGING_BACKUP_SSH:-}" ]]; then
    ssh -n -o BatchMode=yes "$STAGING_BACKUP_SSH" "$1"
  else
    bash -c "$1"
  fi
}

# sql <database> <statement>
sql() {
  k exec "$POD" -- psql -U greenhouse -d "$1" -XAtq -v ON_ERROR_STOP=1 -c "$2"
}

database_exists() {
  [[ "$(sql postgres "SELECT count(*) FROM pg_database WHERE datname = '$1'")" == 1 ]]
}

has_subscriptions_table() {
  [[ "$(sql "$1" "SELECT to_regclass('public.push_subscriptions') IS NOT NULL")" == t ]]
}

check_access
k get pod "$POD" -o name >/dev/null || fail "Staging is not deployed. Run scripts/staging/deploy.sh first"

# Backups are renamed into place when complete, so any *.dump.gz here is whole.
dump="$(on_backup_host "ls -1 '${STAGING_BACKUP_DIR}' | grep -E '^green-house_[A-Za-z0-9_-]+[.]dump[.]gz\$' | sort | tail -n 1")" \
  || fail "Cannot list backups in ${STAGING_BACKUP_DIR}"
[[ -n "$dump" ]] || fail "No backup found in ${STAGING_BACKUP_DIR}"
age_hours="$(on_backup_host "echo \$(( (\$(date +%s) - \$(stat -c %Y '${STAGING_BACKUP_DIR}/${dump}')) / 3600 ))")"
log "Backup: ${dump} (${age_hours}h old)"
[[ "$age_hours" -le 26 ]] || echo "[WARN] The latest backup is older than a day. Check the production backup job."

if [[ "${SKIP_CONFIRM:-false}" != true ]]; then
  read -r -p "Replace the database of ${NAMESPACE} with this backup? [y/N] " answer
  case "$answer" in
    y | Y | yes | YES) ;;
    *) echo "Cancelled."; exit 0 ;;
  esac
fi

log "Restoring into ${NEXT}"
sql postgres "DROP DATABASE IF EXISTS ${NEXT} WITH (FORCE)"
sql postgres "CREATE DATABASE ${NEXT}"
# Production-only roles do not exist here: no owners, no grants.
on_backup_host "cat '${STAGING_BACKUP_DIR}/${dump}'" | gzip -dc |
  k exec -i "$POD" -- pg_restore -U greenhouse -d "$NEXT" --no-owner --no-privileges --exit-on-error
version="$(sql "$NEXT" "SELECT max(version::int) FROM flyway_schema_history WHERE success")"
[[ "$version" =~ ^[0-9]+$ ]] || fail "The restored database has no Flyway history"
echo "Restored: V${version}"

if has_subscriptions_table "$NEXT"; then
  sql "$NEXT" "DELETE FROM push_subscriptions" # pending deliveries go with them (ON DELETE CASCADE)
  [[ "$(sql "$NEXT" "SELECT (SELECT count(*) FROM push_subscriptions) + (SELECT count(*) FROM push_deliveries)")" == 0 ]] \
    || fail "Production push subscriptions are still in ${NEXT}"
  echo "Removed production push subscriptions"
fi

log "Swapping databases"
k scale deployment/green-house-backend --replicas=0
k wait --for=delete pod -l app.kubernetes.io/component=backend --timeout=90s
if database_exists "$PREV"; then
  echo "The previous refresh did not finish: keeping its ${PREV}"
  sql postgres "DROP DATABASE IF EXISTS ${DB} WITH (FORCE)"
else
  sql postgres "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB}'" >/dev/null
  sql postgres "ALTER DATABASE ${DB} RENAME TO ${PREV}"
fi
sql postgres "ALTER DATABASE ${NEXT} RENAME TO ${DB}"

log "Starting backend"
k scale deployment/green-house-backend --replicas=1
wait_deployment green-house-backend

if has_subscriptions_table "$PREV"; then
  has_subscriptions_table "$DB" \
    || fail "The running image has no push_subscriptions table. Deploy a newer image and refresh again; ${PREV} keeps the test devices"
  k exec "$POD" -- bash -o pipefail -c "
    psql -U greenhouse -d ${PREV} -Xq -v ON_ERROR_STOP=1 -c 'COPY push_subscriptions (${SUBSCRIPTION_COLUMNS}) TO STDOUT' |
    psql -U greenhouse -d ${DB} -Xq -v ON_ERROR_STOP=1 -c 'COPY push_subscriptions (${SUBSCRIPTION_COLUMNS}) FROM STDIN'"
  echo "Kept test device subscriptions: $(sql "$DB" "SELECT count(*) FROM push_subscriptions")"
fi
sql postgres "DROP DATABASE ${PREV} WITH (FORCE)"

if [[ -n "${STAGING_PHOTOS_DIR:-}" ]]; then
  log "Copying slip photos"
  # Published photos only (<shard>/<uuid>.<ext>): uploads in progress have another name. Files never
  # change once published. Photos added on staging stay on disk without a reference.
  on_backup_host "set -o pipefail; cd '${STAGING_PHOTOS_DIR}' && find . -mindepth 2 -maxdepth 2 -type f -name '[0-9a-f]*' -print0 | tar --null -T - -cf -" |
    k exec -i deployment/green-house-backend -- tar -C "$PHOTOS_ROOT" --no-same-permissions -xf -
  keys="$(sql "$DB" "SELECT storage_key FROM sales_slip_photos ORDER BY 1")"
  missing="$(k exec -i deployment/green-house-backend -- sh -c "cd ${PHOTOS_ROOT} && while read -r key; do [ -z \"\$key\" ] || [ -s \"\$key\" ] || echo \"\$key\"; done" <<<"$keys" | wc -l)"
  echo "Photos: $(grep -c . <<<"$keys" || true) referenced, ${missing} missing"
  [[ "$missing" == 0 ]] || echo "[WARN] Some photos were removed from production after the backup"
fi

log "Refreshed from ${dump}: V${version} -> V$(sql "$DB" "SELECT max(version::int) FROM flyway_schema_history WHERE success")"
