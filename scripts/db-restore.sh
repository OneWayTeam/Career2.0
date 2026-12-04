#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL restore script for Career Navigator 2.0
# Usage: ./scripts/db-restore.sh <backup_file.dump> [--yes]

if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup_file.dump> [--yes]"
  exit 1
fi

BACKUP_FILE="$1"
AUTO_CONFIRM="${2:-}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-career-nav-postgres}"
PG_USER="${POSTGRES_USER:-career_nav}"
PG_DB="${POSTGRES_DB:-career_nav_dev}"

if [ ! -f "${BACKUP_FILE}" ]; then
  echo "[db-restore] ERROR: Backup file not found: ${BACKUP_FILE}" >&2
  exit 1
fi

if [ "${AUTO_CONFIRM}" != "--yes" ]; then
  echo "WARNING: This will overwrite objects in database '${PG_DB}' from '${BACKUP_FILE}'."
  read -r -p "Type RESTORE to continue: " CONFIRM
  if [ "${CONFIRM}" != "RESTORE" ]; then
    echo "[db-restore] Aborted."
    exit 1
  fi
fi

if [ -n "${DATABASE_URL:-}" ] && command -v pg_restore >/dev/null 2>&1; then
  echo "[db-restore] Restoring via local pg_restore from ${BACKUP_FILE}"
  pg_restore --clean --if-exists --no-owner --no-acl --dbname="${DATABASE_URL}" "${BACKUP_FILE}"
else
  echo "[db-restore] Restoring via docker container '${CONTAINER_NAME}' from ${BACKUP_FILE}"
  docker exec -i "${CONTAINER_NAME}" pg_restore -U "${PG_USER}" -d "${PG_DB}" --clean --if-exists --no-owner --no-acl < "${BACKUP_FILE}"
fi

echo "[db-restore] Restore completed successfully."
