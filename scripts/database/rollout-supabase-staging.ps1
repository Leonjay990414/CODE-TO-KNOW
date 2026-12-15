<#
.SYNOPSIS
    CODE TO KNOW - Safe End-to-End Supabase STAGING Migration, Storage & RLS Rollout Script
.DESCRIPTION
    Automates the remaining Supabase Staging rollout in a single, repeatable, zero-secret command:
      Step 1/4: Mandatory Staging backup + `pg_restore --list` verification (HARD ABORT if backup fails).
      Step 2/4: `npx prisma migrate deploy` & `npx prisma migrate status` (applies Migration #4 & #5).
      Step 3/4: Applies Private Storage Bucket SQL (`teacher-verification-docs`) AND safe post-migration
                RLS re-sync (`<KEEP_EXISTING>` mode — NEVER overwrites live `app_runtime` password).
      Step 4/4: Runs `verify:staging:db` (least-privilege `app_runtime`) to confirm 43 tables + Triple Append-Only.

    SECURITY GUARANTEES:
    - Permanently blocks Production Supabase Ref (`ypibmyfxfhsyfdwxprpi`) and Production Pooler/Web.
    - Refuses to execute cloud migrations unless Step 1 Staging backup + `pg_restore --list` PASSES.
    - Never writes passwords, tokens, or connection strings to disk, logs, or Git.
    - Clears all temporary environment variables and temp SQL files in `finally {}`.
#>

[CmdletBinding()]
param (
    [string]$ProjectRef = 'jgtmtlrckujfkcyoheqy',
    [string]$PoolerHost = 'aws-1-ap-northeast-1.pooler.supabase.com',
    [string]$StagingWebOrigin = 'https://code-to-know-staging-web.onrender.com',
    [string]$VerifiedBackupDump,
    [switch]$IncludeSeedCheck,
    [switch]$DryRun
)

Set-StrictMode -Version Latest
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'

$PRODUCTION_REF = 'ypibmyfxfhsyfdwxprpi'
$PRODUCTION_POOLER_FRAGMENT = 'aws-0-ap-southeast-2'
$PINNED_PG17_IMAGE = 'postgres@sha256:3540c0362c809df084ffac0ae69fe794515f9de92692f02178bcdce0ef0302ac'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$BackendDir = Join-Path $RepoRoot 'backend'
$CaCertPath = Join-Path $BackendDir 'certs\prod-supabase-ca.crt'
$BackupScriptPath = Join-Path $PSScriptRoot 'backup-supabase-staging.ps1'
$BucketSqlPath = Join-Path $PSScriptRoot 'supabase_staging_teacher_storage_bucket.sql'
$RlsSqlPath = Join-Path $PSScriptRoot 'supabase_staging_least_privilege_rls.sql'
$Mig4Path = Join-Path $BackendDir 'prisma\migrations\20261203120000_add_ctk_email_01_notification_module\migration.sql'
$Mig5Path = Join-Path $BackendDir 'prisma\migrations\20261204000000_add_teacher_verification_batch02\migration.sql'
$Mig15Path = Join-Path $BackendDir 'prisma\migrations\20261214000000_membership_upgrade_and_bidirectional_sync\migration.sql'

function ConvertFrom-SecureStringPlain([Security.SecureString]$Secure) {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
    try {
        return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

function Invoke-StagingPsqlFile([string]$SqlFilePath, [string]$PgPlainPassword, [string]$Label) {
    $resolvedSql = (Resolve-Path $SqlFilePath).Path
    $sqlDir = [System.IO.Path]::GetDirectoryName($resolvedSql)
    $sqlName = [System.IO.Path]::GetFileName($resolvedSql)
    $caFull = (Resolve-Path $CaCertPath).Path
    $caDir = [System.IO.Path]::GetDirectoryName($caFull)
    $caName = [System.IO.Path]::GetFileName($caFull)
    $pgUser = "postgres.${ProjectRef}"

    $containerCmd = "tr -d '\r' | { IFS= read -r PGPASSWORD; export PGPASSWORD; exec psql -v ON_ERROR_STOP=1 -h $PoolerHost -p 5432 -U $pgUser -d postgres -f /sql/$sqlName; }"

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'docker'
    $dockerArgs = @(
        'run', '-i', '--rm',
        '-e', 'PGSSLMODE=verify-full',
        '-e', "PGSSLROOTCERT=/certs/$caName",
        '-v', "`"${caDir}:/certs:ro`"",
        '-v', "`"${sqlDir}:/sql:ro`"",
        $PINNED_PG17_IMAGE,
        'sh', '-c', "`"$containerCmd`""
    )
    $psi.Arguments = $dockerArgs -join ' '
    $psi.UseShellExecute = $false
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    $null = $proc.Start()

    $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
    $stderrTask = $proc.StandardError.ReadToEndAsync()

    $proc.StandardInput.WriteLine($PgPlainPassword)
    $proc.StandardInput.Flush()
    $proc.StandardInput.Close()

    $proc.WaitForExit()
    $stdoutText = $stdoutTask.GetAwaiter().GetResult()
    $stderrText = $stderrTask.GetAwaiter().GetResult()

    if ($proc.ExitCode -ne 0) {
        throw "[$Label] psql execution failed (ExitCode=$($proc.ExitCode)). Stderr: $stderrText"
    }
    Write-Host "[PASS] [$Label] SQL applied cleanly via PG 17 verify-full." -ForegroundColor Green
    if (-not [string]::IsNullOrWhiteSpace($stdoutText)) {
        Write-Host ($stdoutText.Trim()) -ForegroundColor DarkGray
    }
}

Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host '  CODE TO KNOW - Supabase STAGING Rollout (Backup -> Migrate -> RLS)' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan

# 0. Strict Staging Isolation & Pre-Flight Asset Check
if ([string]::IsNullOrWhiteSpace($ProjectRef) -or $ProjectRef -notmatch '^[a-z0-9]{12,32}$') {
    throw "[INVALID TARGET] Unexpected ProjectRef: '$ProjectRef'"
}
if ($ProjectRef -ieq $PRODUCTION_REF) {
    throw "[AUTH-03 BLOCKED] Production Supabase Ref '$ProjectRef' is permanently forbidden!"
}
if ($PoolerHost.ToLowerInvariant().Contains($PRODUCTION_POOLER_FRAGMENT) -or $PoolerHost -notmatch '\.pooler\.supabase\.com$') {
    throw "[AUTH-03 BLOCKED] Invalid or Production PoolerHost: '$PoolerHost'"
}
if ($StagingWebOrigin -match 'code-to-know-web\.onrender\.com') {
    throw '[AUTH-03 BLOCKED] Refusing to use Production static site origin for Staging.'
}

foreach ($requiredFile in @($CaCertPath, $BackupScriptPath, $BucketSqlPath, $RlsSqlPath, $Mig4Path, $Mig5Path, $Mig15Path)) {
    if (-not (Test-Path $requiredFile)) {
        throw "Missing required rollout file: $requiredFile"
    }
}

# Verify RLS script supports <KEEP_EXISTING> so live passwords are never rotated
$rlsRawText = Get-Content -Path $RlsSqlPath -Raw -Encoding UTF8
if (-not $rlsRawText.Contains('<KEEP_EXISTING>')) {
    throw 'Safety check failed: supabase_staging_least_privilege_rls.sql does not support <KEEP_EXISTING> mode.'
}

if ($DryRun) {
    Write-Host "`n[DryRun Mode] Verifying backup script, Docker PG 17 psql, migrations #4/#5, Bucket SQL & RLS SQL..." -ForegroundColor Yellow
    & $BackupScriptPath -ProjectRef $ProjectRef -PoolerHost $PoolerHost -DryRun
    if ($LASTEXITCODE -ne 0) { throw 'backup-supabase-staging.ps1 -DryRun failed.' }
    $psqlVer = (& docker run --rm $PINNED_PG17_IMAGE psql --version 2>&1)
    if ($LASTEXITCODE -ne 0) { throw "Docker PG 17 psql check failed: $psqlVer" }
    Write-Host "[PASS] Docker psql verified: $psqlVer" -ForegroundColor Green
    Write-Host '[PASS] All rollout assets present (Migration #4, Migration #5, Private Bucket SQL, Safe <KEEP_EXISTING> RLS SQL).' -ForegroundColor Green
    Write-Host '[PASS] Rollout DryRun completed with 0 database connections and 0 writes.' -ForegroundColor Green
    exit 0
}

Write-Host "Target Staging Ref : $ProjectRef" -ForegroundColor Gray
Write-Host "Session Pooler     : ${PoolerHost}:5432" -ForegroundColor Gray
Write-Host "Staging Web Origin : $StagingWebOrigin" -ForegroundColor Gray

$pgPlain = $null
$rtPlain = $null
$tempRlsPath = $null

Push-Location $BackendDir
try {
    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
    Remove-Item Env:DIRECT_URL -ErrorAction SilentlyContinue
    Remove-Item Env:MIGRATION_DATABASE_URL -ErrorAction SilentlyContinue
    Remove-Item Env:STAGING_APP_RUNTIME_PASSWORD -ErrorAction SilentlyContinue

    # Interactive masked Staging postgres password (used ONLY for Steps 1-3, scrubbed immediately after)
    $pgSec = Read-Host "1. Enter Supabase STAGING 'postgres.${ProjectRef}' password (hidden input)" -AsSecureString
    $pgPlain = (ConvertFrom-SecureStringPlain $pgSec).TrimEnd("`r", "`n")
    if ([string]::IsNullOrWhiteSpace($pgPlain)) { throw 'Staging postgres password cannot be empty.' }

    # STEP 1/4: Mandatory Backup Gate (HARD ABORT if backup or pg_restore --list fails)
    Write-Host "`n[Step 1/4] Mandatory Pre-Migration Staging Backup & pg_restore --list Verification..." -ForegroundColor Yellow
    if (-not [string]::IsNullOrWhiteSpace($VerifiedBackupDump)) {
        $backupResult = & $BackupScriptPath -ProjectRef $ProjectRef -PoolerHost $PoolerHost -VerifyDumpPath $VerifiedBackupDump
    } else {
        $backupResult = & $BackupScriptPath -ProjectRef $ProjectRef -PoolerHost $PoolerHost -PasswordSecure $pgSec
    }
    if ($LASTEXITCODE -ne 0 -or $null -eq $backupResult) {
        throw '[ABORTED] Mandatory Staging backup failed. Zero cloud migrations were executed.'
    }
    $pgSec = $null

    # STEP 2/4: Prisma Migrate Deploy & Status (Migration #4 + #5)
    Write-Host "`n[Step 2/4] Applying Prisma Migrations (#4 Email + #5 Teacher Verification BATCH 02)..." -ForegroundColor Yellow
    $pgEnc = [Uri]::EscapeDataString($pgPlain)
    $env:NODE_ENV = 'production'
    $env:STAGING_SUPABASE_PROJECT_REF = $ProjectRef
    $env:STAGING_SUPABASE_POOLER_HOST = $PoolerHost
    $env:PGSSLROOTCERT = (Resolve-Path $CaCertPath).Path
    $env:MIGRATION_DATABASE_URL = "postgresql://postgres.${ProjectRef}:${pgEnc}@${PoolerHost}:5432/postgres?sslmode=verify-full&sslrootcert=certs/prod-supabase-ca.crt"
    $env:DIRECT_URL = $env:MIGRATION_DATABASE_URL
    $pgEnc = $null

    npx prisma migrate deploy
    if ($LASTEXITCODE -ne 0) { throw "prisma migrate deploy failed (ExitCode=$LASTEXITCODE)" }
    npx prisma migrate status
    if ($LASTEXITCODE -ne 0) { throw "prisma migrate status failed (ExitCode=$LASTEXITCODE)" }
    Remove-Item Env:DIRECT_URL -ErrorAction SilentlyContinue
    Remove-Item Env:MIGRATION_DATABASE_URL -ErrorAction SilentlyContinue

    # STEP 3/4: Private Storage Bucket SQL + Safe Post-Migration RLS Re-Sync (<KEEP_EXISTING>)
    Write-Host "`n[Step 3/4] Applying Private Storage Bucket SQL & Safe Post-Migration RLS (<KEEP_EXISTING>)..." -ForegroundColor Yellow
    Invoke-StagingPsqlFile -SqlFilePath $BucketSqlPath -PgPlainPassword $pgPlain -Label 'Storage Bucket: teacher-verification-docs'

    # Prepare zero-secret temp copy of RLS SQL using <KEEP_EXISTING> so existing app_runtime password is untouched
    $safeRlsSql = $rlsRawText.Replace('<STRONG_MIGRATION_PASSWORD>', '<KEEP_EXISTING>').Replace('<STRONG_RUNTIME_PASSWORD>', '<KEEP_EXISTING>')
    $tempRlsPath = Join-Path $env:TEMP ("ctk_staging_rls_sync_" + [guid]::NewGuid().ToString('N') + '.sql')
    [System.IO.File]::WriteAllText($tempRlsPath, $safeRlsSql, (New-Object System.Text.UTF8Encoding($false)))

    Invoke-StagingPsqlFile -SqlFilePath $tempRlsPath -PgPlainPassword $pgPlain -Label 'Least-Privilege RLS & Triple Append-Only Sync'

    # Immediately erase postgres password before verification step
    $pgPlain = $null

    # STEP 4/4: Least-Privilege Post-Rollout Verification as app_runtime
    Write-Host "`n[Step 4/4] Running Post-Rollout Staging DB Security & Schema Verification (app_runtime)..." -ForegroundColor Yellow
    $rtSec = Read-Host "2. Enter existing Staging 'app_runtime' password (hidden input, for read-only/rollback verification)" -AsSecureString
    $rtPlain = (ConvertFrom-SecureStringPlain $rtSec).TrimEnd("`r", "`n")
    $rtSec = $null
    if ([string]::IsNullOrWhiteSpace($rtPlain)) { throw 'app_runtime password cannot be empty.' }

    $rtEnc = [Uri]::EscapeDataString($rtPlain)
    $env:STAGING_APP_RUNTIME_PASSWORD = $rtPlain
    $env:DATABASE_URL = "postgresql://app_runtime.${ProjectRef}:${rtEnc}@${PoolerHost}:5432/postgres?sslmode=verify-full"
    $env:CORS_ORIGIN = $StagingWebOrigin
    $env:FRONTEND_URL = $StagingWebOrigin
    $env:SESSION_SECRET = ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))
    $rtPlain = $null
    $rtEnc = $null

    if ($IncludeSeedCheck) {
        npm run verify:staging:db
    } else {
        npm run verify:staging:db -- --schema-only
    }
    if ($LASTEXITCODE -ne 0) { throw "verify:staging:db failed (ExitCode=$LASTEXITCODE)" }

    Write-Host "`n[PASS] Supabase STAGING ($ProjectRef) backup, Migration #4/#5, Private Bucket, and RLS Rollout ALL VERIFIED!" -ForegroundColor Green
} finally {
    Pop-Location
    if ($tempRlsPath -and (Test-Path $tempRlsPath)) {
        Remove-Item $tempRlsPath -Force -ErrorAction SilentlyContinue
    }
    $pgPlain = $null
    $rtPlain = $null
    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
    Remove-Item Env:DIRECT_URL -ErrorAction SilentlyContinue
    Remove-Item Env:MIGRATION_DATABASE_URL -ErrorAction SilentlyContinue
    Remove-Item Env:STAGING_APP_RUNTIME_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:SESSION_SECRET -ErrorAction SilentlyContinue
    Remove-Item Env:PGSSLROOTCERT -ErrorAction SilentlyContinue
    Remove-Item Env:CORS_ORIGIN -ErrorAction SilentlyContinue
    Remove-Item Env:FRONTEND_URL -ErrorAction SilentlyContinue
    Remove-Item Env:STAGING_SUPABASE_PROJECT_REF -ErrorAction SilentlyContinue
    Remove-Item Env:STAGING_SUPABASE_POOLER_HOST -ErrorAction SilentlyContinue
    Remove-Item Env:NODE_ENV -ErrorAction SilentlyContinue
    [System.GC]::Collect()
}
