# PostgreSQL restore script for Career Navigator 2.0 (Windows PowerShell)
# Usage: .\scripts\db-restore.ps1 -BackupFile ".\backups\career_nav_dev_20261204.dump" [-Force]

param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile,
  [switch]$Force,
  [string]$ContainerName = $(if ($env:POSTGRES_CONTAINER) { $env:POSTGRES_CONTAINER } else { "career-nav-postgres" }),
  [string]$PgUser = $(if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "career_nav" }),
  [string]$PgDb = $(if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "career_nav_dev" })
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -Path $BackupFile)) {
  throw "[db-restore] Backup file not found: $BackupFile"
}

if (-not $Force) {
  Write-Warning "This will overwrite objects in database '$PgDb' from '$BackupFile'."
  $confirm = Read-Host "Type RESTORE to continue"
  if ($confirm -ne "RESTORE") {
    Write-Host "[db-restore] Aborted."
    exit 1
  }
}

$pgRestoreCmd = Get-Command pg_restore -ErrorAction SilentlyContinue
if ($env:DATABASE_URL -and $pgRestoreCmd) {
  Write-Host "[db-restore] Restoring via local pg_restore from $BackupFile"
  & pg_restore --clean --if-exists --no-owner --no-acl --dbname="$env:DATABASE_URL" "$BackupFile"
  if ($LASTEXITCODE -ne 0) { throw "pg_restore failed with exit code $LASTEXITCODE" }
} else {
  Write-Host "[db-restore] Restoring via docker container '$ContainerName' from $BackupFile"
  $tmpInContainer = "/tmp/restore_$(Get-Date -Format 'yyyyMMdd_HHmmss').dump"
  & docker cp $BackupFile "${ContainerName}:${tmpInContainer}"
  & docker exec $ContainerName pg_restore -U $PgUser -d $PgDb --clean --if-exists --no-owner --no-acl $tmpInContainer
  $exitCode = $LASTEXITCODE
  & docker exec $ContainerName rm -f $tmpInContainer
  if ($exitCode -ne 0) { throw "pg_restore inside container failed with exit code $exitCode" }
}

Write-Host "[db-restore] Restore completed successfully."
