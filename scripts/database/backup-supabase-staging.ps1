<#
.SYNOPSIS
    CODE TO KNOW - Independent Supabase STAGING PostgreSQL 17 Logical Backup & Verification Script
.DESCRIPTION
    Performs a safe, zero-secret logical backup (`pg_dump -Fc`) of the independent
    Supabase STAGING database (`code-to-know-staging`) using a pinned PostgreSQL 17
    Docker client image, computes SHA-256, and verifies archive integrity via `pg_restore --list`.

    SECURITY GUARANTEES:
    1. Permanently blocks Production Supabase Ref (`ypibmyfxfhsyfdwxprpi`) and Production Pooler (`aws-0-ap-southeast-2`).
    2. Enforces `PGSSLMODE=verify-full` with read-only mount of `backend/certs/prod-supabase-ca.crt`.
    3. Pins official PostgreSQL 17 client image by immutable RepoDigest (`postgres@sha256:3540c036...`).
    4. Interactive hidden password input (`Read-Host -AsSecureString`) streamed ONLY via container Stdin pipe
       (never placed in CLI args, host env vars, logs, or Git; scrubbed in `finally {}`).
    5. Mandatory post-backup verification via `pg_restore --list` (non-zero entries required).
    6. Exits with non-zero code on ANY failure so downstream migration scripts immediately abort.
#>

[CmdletBinding()]
param (
    [string]$ProjectRef = 'jgtmtlrckujfkcyoheqy',
    [string]$PoolerHost = 'aws-1-ap-northeast-1.pooler.supabase.com',
    [string]$DbUserPrefix = 'postgres',
    [string]$BackupBaseDir = 'C:\Users\user\Documents\CODE-TO-KNOW_STAGING_BACKUPS',
    [switch]$DryRun,
    [string]$VerifyDumpPath,
    [Security.SecureString]$PasswordSecure
)

Set-StrictMode -Version Latest
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'

$PRODUCTION_REF = 'ypibmyfxfhsyfdwxprpi'
$PRODUCTION_POOLER_FRAGMENT = 'aws-0-ap-southeast-2'
$PINNED_PG17_IMAGE = 'postgres@sha256:3540c0362c809df084ffac0ae69fe794515f9de92692f02178bcdce0ef0302ac'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$CaCertPath = Join-Path $RepoRoot 'backend\certs\prod-supabase-ca.crt'

function ConvertFrom-SecureStringPlain([Security.SecureString]$Secure) {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
    try {
        return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

function Assert-StagingIsolation([string]$Ref, [string]$HostName) {
    if ([string]::IsNullOrWhiteSpace($Ref) -or $Ref -notmatch '^[a-z0-9]{12,32}$') {
        throw "[INVALID TARGET] Unexpected Supabase Project Ref format: '$Ref'"
    }
    if ($Ref -ieq $PRODUCTION_REF) {
        throw "[AUTH-03 BLOCKED] Ref '$Ref' is Supabase PRODUCTION! Staging backup script refuses to touch Production."
    }
    if ([string]::IsNullOrWhiteSpace($HostName) -or $HostName -notmatch '\.pooler\.supabase\.com$') {
        throw "[INVALID TARGET] Expected a *.pooler.supabase.com Session Pooler host, got: '$HostName'"
    }
    if ($HostName.ToLowerInvariant().Contains($PRODUCTION_POOLER_FRAGMENT)) {
        throw "[AUTH-03 BLOCKED] Pooler host '$HostName' matches Supabase PRODUCTION region! Aborting."
    }
}

function Invoke-PgRestoreListCheck([string]$DumpFilePath) {
    if (-not (Test-Path $DumpFilePath)) {
        throw "Dump file not found for pg_restore --list verification: $DumpFilePath"
    }
    $resolvedDump = (Resolve-Path $DumpFilePath).Path
    $dumpItem = Get-Item $resolvedDump
    if ($dumpItem.Length -le 0) {
        throw "Dump file is empty (0 bytes): $resolvedDump"
    }

    $dumpDir = $dumpItem.DirectoryName
    $dumpName = $dumpItem.Name

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'docker'
    $psi.Arguments = "run --rm -v `"${dumpDir}:/backups:ro`" $PINNED_PG17_IMAGE pg_restore --list `"/backups/$dumpName`""
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    $null = $proc.Start()
    $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
    $stderrTask = $proc.StandardError.ReadToEndAsync()
    $proc.WaitForExit()

    $stdoutText = $stdoutTask.GetAwaiter().GetResult()
    $stderrText = $stderrTask.GetAwaiter().GetResult()

    if ($proc.ExitCode -ne 0) {
        throw "pg_restore --list failed (ExitCode=$($proc.ExitCode)): $stderrText"
    }

    $tocEntries = @($stdoutText -split "`n" | Where-Object { $_ -match '^\d+;\s+\d+' })
    if ($tocEntries.Count -le 0) {
        throw "pg_restore --list returned 0 archive TOC entries; dump may be corrupt or empty."
    }

    return [PSCustomObject]@{
        DumpPath      = $resolvedDump
        SizeBytes     = $dumpItem.Length
        TocEntryCount = $tocEntries.Count
        Sha256        = (Get-FileHash -Path $resolvedDump -Algorithm SHA256).Hash.ToUpperInvariant()
    }
}

Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host '  CODE TO KNOW - Supabase STAGING Backup & pg_restore Verifier (PG 17)' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan

# 1. Strict Staging-Only Guard (AUTH-03)
Assert-StagingIsolation -Ref $ProjectRef -HostName $PoolerHost

# 2. Verify Root CA Certificate
if (-not (Test-Path $CaCertPath)) {
    throw "Missing Supabase Root CA certificate: $CaCertPath"
}
$CaCertFullPath = (Resolve-Path $CaCertPath).Path
$CaDir = [System.IO.Path]::GetDirectoryName($CaCertFullPath)
$CaFileName = [System.IO.Path]::GetFileName($CaCertFullPath)
$CaSha256 = (Get-FileHash -Path $CaCertFullPath -Algorithm SHA256).Hash.ToUpperInvariant()

# 3. Verify Docker & Pinned PostgreSQL 17 Client Tools
$pgDumpVer = (& docker run --rm $PINNED_PG17_IMAGE pg_dump --version 2>&1)
if ($LASTEXITCODE -ne 0) {
    throw "Failed to run pinned PG 17 Docker image ($PINNED_PG17_IMAGE). Ensure Docker Desktop is running. Output: $pgDumpVer"
}
$pgRestoreVer = (& docker run --rm $PINNED_PG17_IMAGE pg_restore --version 2>&1)
if ($LASTEXITCODE -ne 0) {
    throw "Failed to verify pg_restore in pinned PG 17 Docker image. Output: $pgRestoreVer"
}

Write-Host "Target Ref   : $ProjectRef (STAGING ONLY; Prod $PRODUCTION_REF blocked)" -ForegroundColor Gray
Write-Host "Pooler Host  : ${PoolerHost}:5432" -ForegroundColor Gray
Write-Host "TLS Mode     : PGSSLMODE=verify-full (CA SHA-256: $($CaSha256.Substring(0,16))...)" -ForegroundColor Gray
Write-Host "PG Tools     : $pgDumpVer | $pgRestoreVer" -ForegroundColor Green

# Optional Mode A: Verify an existing dump file via pg_restore --list
if (-not [string]::IsNullOrWhiteSpace($VerifyDumpPath)) {
    Write-Host "`n[VerifyDumpPath Mode] Running pg_restore --list & SHA-256 verification..." -ForegroundColor Yellow
    $verified = Invoke-PgRestoreListCheck -DumpFilePath $VerifyDumpPath
    Write-Host "[PASS] Dump verified: $($verified.DumpPath)" -ForegroundColor Green
    Write-Host "       Size    : $($verified.SizeBytes) bytes" -ForegroundColor Gray
    Write-Host "       TOC     : $($verified.TocEntryCount) archive entries" -ForegroundColor Gray
    Write-Host "       SHA-256 : $($verified.Sha256)" -ForegroundColor Gray
    return $verified
}

# Build timestamped anti-overwrite backup directory outside repository
$timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$targetDirPath = Join-Path $BackupBaseDir "STAGING_${ProjectRef}_${timestamp}"
$dumpFileName = "code_to_know_staging_${ProjectRef}_${timestamp}.dump"
$dumpFilePath = Join-Path $targetDirPath $dumpFileName
$shaFilePath = "$dumpFilePath.sha256"
$infoFilePath = Join-Path $targetDirPath 'backup_info.json'

if (Test-Path $targetDirPath) {
    throw "Anti-overwrite guard: target backup directory already exists ($targetDirPath)"
}

# Ensure backup directory is strictly outside the Git repository
$resolvedBaseParent = [System.IO.Path]::GetFullPath($BackupBaseDir).TrimEnd('\')
$repoPrefix = $RepoRoot.TrimEnd('\') + '\'
if (($resolvedBaseParent -ieq $RepoRoot.TrimEnd('\')) -or $resolvedBaseParent.StartsWith($repoPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "[SECURITY GUARD] Backup directory must be OUTSIDE the Git repository ($RepoRoot)."
}

# Optional Mode B: Offline Dry-Run
if ($DryRun) {
    Write-Host "`n[DryRun Mode] Offline safety checks PASSED (0 network calls, 0 files written):" -ForegroundColor Green
    Write-Host "  Planned Backup Dir : $targetDirPath" -ForegroundColor Gray
    Write-Host "  Planned Dump File  : $dumpFilePath" -ForegroundColor Gray
    Write-Host "  AUTH-03 Isolation  : PASS (Production Ref & Pooler permanently blocked)" -ForegroundColor Gray
    Write-Host "  Pinned PG 17 Image : $PINNED_PG17_IMAGE" -ForegroundColor Gray
    exit 0
}

# 4. Interactive hidden password prompt (or SecureString from parent script)
$plainPass = $null
try {
    if ($null -eq $PasswordSecure) {
        Write-Host "`nEnter Supabase STAGING 'postgres.${ProjectRef}' password (hidden input, never logged):" -ForegroundColor Yellow
        $PasswordSecure = Read-Host -Prompt 'Staging DB Password' -AsSecureString
    }
    if ($null -eq $PasswordSecure -or $PasswordSecure.Length -eq 0) {
        throw 'Staging DB password cannot be empty.'
    }

    $plainPass = (ConvertFrom-SecureStringPlain $PasswordSecure).TrimEnd("`r", "`n")
    if ([string]::IsNullOrWhiteSpace($plainPass)) {
        throw 'Staging DB password cannot be whitespace.'
    }

    New-Item -ItemType Directory -Path $targetDirPath -Force | Out-Null
    Write-Host "[1/3] Created isolated backup directory: $targetDirPath" -ForegroundColor Green

    # 5. Execute controlled pg_dump -Fc inside pinned PG 17 container via Stdin password pipe
    $pgUser = "${DbUserPrefix}.${ProjectRef}"
    Write-Host "[2/3] Running pg_dump -Fc against Staging ($pgUser @ ${PoolerHost}:5432, verify-full)..." -ForegroundColor Yellow

    $containerCmd = "tr -d '\r' | { IFS= read -r PGPASSWORD; export PGPASSWORD; exec pg_dump -h $PoolerHost -p 5432 -U $pgUser -d postgres -Fc --no-owner --no-acl -f /backups/$dumpFileName; }"

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'docker'
    $dockerArgs = @(
        'run', '-i', '--rm',
        '-e', 'PGSSLMODE=verify-full',
        '-e', "PGSSLROOTCERT=/certs/$CaFileName",
        '-v', "`"${CaDir}:/certs:ro`"",
        '-v', "`"${targetDirPath}:/backups:rw`"",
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

    $proc.StandardInput.WriteLine($plainPass)
    $proc.StandardInput.Flush()
    $proc.StandardInput.Close()

    # Immediately erase plaintext password from memory
    $plainPass = $null

    $proc.WaitForExit()
    $capturedStdout = $stdoutTask.GetAwaiter().GetResult()
    $capturedStderr = $stderrTask.GetAwaiter().GetResult()

    if ($proc.ExitCode -ne 0) {
        if (Test-Path $dumpFilePath) {
            Remove-Item $dumpFilePath -Force -ErrorAction SilentlyContinue
        }
        throw "Staging pg_dump failed (ExitCode=$($proc.ExitCode)). Stderr: $capturedStderr"
    }

    # 6. Mandatory post-backup verification: SHA-256 + pg_restore --list
    Write-Host '[3/3] Verifying archive integrity via pg_restore --list and SHA-256...' -ForegroundColor Yellow
    $verified = Invoke-PgRestoreListCheck -DumpFilePath $dumpFilePath

    "$($verified.Sha256)  $dumpFileName" | Set-Content -Path $shaFilePath -Encoding UTF8

    $backupInfo = [ordered]@{
        environment         = 'staging'
        projectRef          = $ProjectRef
        poolerHost          = $PoolerHost
        tlsMode             = 'verify-full'
        pgToolsVersion      = "$pgDumpVer"
        pinnedDockerImage   = $PINNED_PG17_IMAGE
        dumpFileName        = $dumpFileName
        dumpSizeBytes       = $verified.SizeBytes
        sha256              = $verified.Sha256
        pgRestoreListPassed = $true
        pgRestoreTocEntries = $verified.TocEntryCount
        createdAtUtc        = (Get-Date).ToUniversalTime().ToString('o')
    }
    $backupInfo | ConvertTo-Json -Depth 4 | Set-Content -Path $infoFilePath -Encoding UTF8

    Write-Host "`n[PASS] Staging backup completed and verified!" -ForegroundColor Green
    Write-Host "  Dump File : $($verified.DumpPath)" -ForegroundColor Gray
    Write-Host "  Size      : $($verified.SizeBytes) bytes" -ForegroundColor Gray
    Write-Host "  TOC Items : $($verified.TocEntryCount)" -ForegroundColor Gray
    Write-Host "  SHA-256   : $($verified.Sha256)" -ForegroundColor Gray
    return $verified
} finally {
    $plainPass = $null
    $PasswordSecure = $null
    [System.GC]::Collect()
}
