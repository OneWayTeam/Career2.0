# PostgreSQL backup script for Career Navigator 2.0 (Windows PowerShell)
# Usage: .\scripts\db-backup.ps1 [-OutputDir ".\backups"]

param(
  [string]$OutputDir = ".\backups",
  [string]$ContainerName = $(if ($env:POSTGRES_CONTAINER) { $env:POSTGRES_CONTAINER } else { "career-nav-postgres" }),
  [string]$PgUser = $(if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "career_nav" }),
  [string]$PgDb = $(if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "career_nav_dev" })
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -Path $OutputDir)) {
  New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$BackupFile = Join-Path $OutputDir "${PgDb}_${Timestamp}.dump"

$pgDumpCmd = Get-Command pg_dump -ErrorAction SilentlyContinue
if ($env:DATABASE_URL -and $pgDumpCmd) {
  Write-Host "[db-backup] Creating backup via local pg_dump -> $BackupFile"
  & pg_dump --format=custom --no-owner --no-acl --file="$BackupFile" "$env:DATABASE_URL"
} else {
  Write-Host "[db-backup] Creating backup via docker container '$ContainerName' -> $BackupFile"
  $tmpInContainer = "/tmp/${PgDb}_${Timestamp}.dump"
  & docker exec $ContainerName pg_dump -U $PgUser -d $PgDb --format=custom --no-owner --no-acl -f $tmpInContainer
  if ($LASTEXITCODE -ne 0) { throw "pg_dump inside container failed with exit code $LASTEXITCODE" }
  & docker cp "${ContainerName}:${tmpInContainer}" $BackupFile
  & docker exec $ContainerName rm -f $tmpInContainer
}

Write-Host "[db-backup] Backup completed successfully: $BackupFile"
