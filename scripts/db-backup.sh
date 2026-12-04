#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL backup script for Career Navigator 2.0
# Usage: ./scripts/db-backup.sh [output_dir]

OUTPUT_DIR="${1:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
CONTAINER_NAME="${POSTGRES_CONTAINER:-career-nav-postgres}"
PG_USER="${POSTGRES_USER:-career_nav}"
PG_DB="${POSTGRES_DB:-career_nav_dev}"

mkdir -p "${OUTPUT_DIR}"
BACKUP_FILE="${OUTPUT_DIR}/${PG_DB}_${TIMESTAMP}.dump"

if [ -n "${DATABASE_URL:-}" ] && command -v pg_dump >/dev/null 2>&1; then
  echo "[db-backup] Creating backup via local pg_dump -> ${BACKUP_FILE}"
  pg_dump --format=custom --no-owner --no-acl "${DATABASE_URL}" > "${BACKUP_FILE}"
else
  echo "[db-backup] Creating backup via docker container '${CONTAINER_NAME}' -> ${BACKUP_FILE}"
  docker exec -i "${CONTAINER_NAME}" pg_dump -U "${PG_USER}" -d "${PG_DB}" --format=custom --no-owner --no-acl > "${BACKUP_FILE}"
fi

echo "[db-backup] Backup completed successfully: ${BACKUP_FILE}"
