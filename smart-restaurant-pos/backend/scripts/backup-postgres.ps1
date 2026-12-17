param(
  [switch]$InstallDailyTask,
  [ValidateRange(1, 3650)]
  [int]$RetentionDays = 14
)

$ErrorActionPreference = 'Stop'
$backendRoot = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $backendRoot '.env'
$backupDirectory = Join-Path $backendRoot 'backups'

if (-not (Test-Path -LiteralPath $envFile -PathType Leaf)) {
  throw "Backend environment file not found: $envFile"
}

$databaseLine = Get-Content -LiteralPath $envFile |
  Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } |
  Select-Object -First 1
if (-not $databaseLine) {
  throw 'DATABASE_URL is not configured in the backend environment file.'
}

$databaseUrl = ($databaseLine -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
try {
  $databaseUri = [Uri]$databaseUrl
} catch {
  throw 'DATABASE_URL must be a valid PostgreSQL connection URL.'
}
if ($databaseUri.Scheme -notin @('postgres', 'postgresql') -or -not $databaseUri.Host) {
  throw 'DATABASE_URL must use a PostgreSQL connection URL.'
}

$userInfo = $databaseUri.UserInfo -split ':', 2
if (-not $userInfo[0]) {
  throw 'DATABASE_URL must include a PostgreSQL username.'
}
$databaseName = [Uri]::UnescapeDataString($databaseUri.AbsolutePath.TrimStart('/'))
if (-not $databaseName) {
  throw 'DATABASE_URL must include a PostgreSQL database name.'
}
$databasePort = if ($databaseUri.Port -gt 0) { $databaseUri.Port } else { 5432 }

$pgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
if (-not $pgDump) {
  throw 'pg_dump was not found. Install PostgreSQL command-line tools or add pg_dump to PATH.'
}

if ($InstallDailyTask) {
  $taskName = 'Smart Restaurant POS PostgreSQL Backup'
  if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
    throw "Scheduled task already exists: $taskName"
  }

  $powershellExe = (Get-Command powershell.exe -ErrorAction Stop).Source
  $arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -RetentionDays $RetentionDays"
  $action = New-ScheduledTaskAction -Execute $powershellExe -Argument $arguments
  $trigger = New-ScheduledTaskTrigger -Daily -At '2:00AM'
  $principal = New-ScheduledTaskPrincipal `
    -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) `
    -LogonType Interactive `
    -RunLevel Limited

  Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Principal $principal `
    -Description "Creates daily PostgreSQL backups and retains the most recent $RetentionDays days." |
    Out-Null
  Write-Output "Daily backup task registered for 2:00 AM; it runs when this Windows user is logged in."
  return
}

New-Item -ItemType Directory -Path $backupDirectory -Force | Out-Null
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupFile = Join-Path $backupDirectory "smart-pos-$timestamp.dump"
$previousPassword = $env:PGPASSWORD
$previousSslMode = $env:PGSSLMODE

try {
  if ($userInfo.Count -gt 1) {
    $env:PGPASSWORD = [Uri]::UnescapeDataString($userInfo[1])
  } else {
    $env:PGPASSWORD = ''
  }

  if ($databaseUri.Query -match '(?:\?|&)sslmode=([^&]+)') {
    $env:PGSSLMODE = [Uri]::UnescapeDataString($Matches[1])
  }

  $dumpArguments = @(
    '--no-password',
    '--format=custom',
    '--host', $databaseUri.DnsSafeHost,
    '--port', $databasePort,
    '--username', [Uri]::UnescapeDataString($userInfo[0]),
    '--dbname', $databaseName,
    '--file', $backupFile
  )
  & $pgDump.Source @dumpArguments
  if ($LASTEXITCODE -ne 0) {
    throw "pg_dump failed with exit code $LASTEXITCODE."
  }

  $backup = Get-Item -LiteralPath $backupFile -ErrorAction Stop
  if ($backup.Length -le 0) {
    throw 'pg_dump produced an empty backup file.'
  }

  $cutoff = (Get-Date).AddDays(-$RetentionDays)
  Get-ChildItem -LiteralPath $backupDirectory -Filter 'smart-pos-*.dump' -File |
    Where-Object { $_.LastWriteTime -lt $cutoff } |
    Remove-Item -Force

  Write-Output "PostgreSQL backup completed: $($backup.Name) ($($backup.Length) bytes)"
} catch {
  if (Test-Path -LiteralPath $backupFile -PathType Leaf) {
    Remove-Item -LiteralPath $backupFile -Force
  }
  throw
} finally {
  $env:PGPASSWORD = $previousPassword
  $env:PGSSLMODE = $previousSslMode
}
