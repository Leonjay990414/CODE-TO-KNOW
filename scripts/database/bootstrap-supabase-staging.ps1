<#
.SYNOPSIS
  CODE TO KNOW - Zero-Secret Interactive Supabase Staging Bootstrapper
.DESCRIPTION
  Runs Prisma Migration, guides SQL Editor Least-Privilege RLS execution,
  runs all official Staging Seeds (Role + 605 Theory + 5 Practical Tasks + Admin),
  and executes the 8-point verify:staging:db audit against an independent
  Supabase Staging project (code-to-know-staging).

  SECURITY GUARANTEES:
  - Permanently blocks Supabase Production Ref (ypibmyfxfhsyfdwxprpi).
  - Never echoes, logs, or writes passwords or connection strings to disk.
  - Enforces TLS sslmode=verify-full with backend/certs/prod-supabase-ca.crt.
  - Clears all sensitive environment variables automatically in finally {}.
#>

param(
  [switch]$SchemaOnly,
  [switch]$VerifyOnly,
  [switch]$SeedOnly,
  [switch]$ResetRuntimePassword,
  [string]$ProjectRef = 'jgtmtlrckujfkcyoheqy',
  [string]$DefaultPoolerHost = 'aws-1-ap-northeast-1.pooler.supabase.com'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$PRODUCTION_REF = 'ypibmyfxfhsyfdwxprpi'
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$BackendDir = Join-Path $RepoRoot 'backend'
$CaCertPath = Join-Path $BackendDir 'certs\prod-supabase-ca.crt'
$RlsSqlPath = Join-Path $RepoRoot 'scripts\database\supabase_staging_least_privilege_rls.sql'

if (-not (Test-Path $CaCertPath)) {
  throw "Missing Supabase Root CA certificate: $CaCertPath"
}
if (-not (Test-Path $RlsSqlPath)) {
  throw "Missing RLS SQL script: $RlsSqlPath"
}

function ConvertFrom-SecureStringPlain([Security.SecureString]$Secure) {
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host '  CODE TO KNOW - Independent Supabase Staging Bootstrapper' -ForegroundColor Cyan
Write-Host '  (Zero passwords logged; Production Ref permanently blocked)' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan

$StagingRefInput = (Read-Host "1. Enter Supabase Staging Project Ref [default: $ProjectRef]").Trim()
$StagingRef = if ([string]::IsNullOrWhiteSpace($StagingRefInput)) { $ProjectRef } else { $StagingRefInput }
if ([string]::IsNullOrWhiteSpace($StagingRef)) {
  throw 'Staging Project Ref cannot be empty.'
}
if ($StagingRef -ieq $PRODUCTION_REF) {
  throw "[AUTH-03 BLOCKED] Ref '$StagingRef' is Supabase PRODUCTION! Aborting immediately."
}
if ($StagingRef -notmatch '^[a-z0-9]{12,32}$') {
  throw "Unexpected Supabase Project Ref format: $StagingRef"
}

Write-Host '  Note: db.<ref>.supabase.co is IPv6-only on Free Tier. Use the IPv4 Session Pooler Host from Supabase Dashboard -> Connect -> Session pooler (Port 5432).' -ForegroundColor Gray
$PoolerHostInput = (Read-Host "2. Enter Supabase Session Pooler Host [default: $DefaultPoolerHost]").Trim()
$PoolerHost = if ([string]::IsNullOrWhiteSpace($PoolerHostInput)) { $DefaultPoolerHost } else { $PoolerHostInput }
if ($PoolerHost -notmatch '\.pooler\.supabase\.com$') {
  throw "Expected a *.pooler.supabase.com Session Pooler host, got: $PoolerHost"
}

$StagingWebOrigin = (Read-Host '3. Enter Staging Web Origin [default: https://code-to-know-staging-web.onrender.com]').Trim()
if ([string]::IsNullOrWhiteSpace($StagingWebOrigin)) {
  $StagingWebOrigin = 'https://code-to-know-staging-web.onrender.com'
}
if ($StagingWebOrigin -match 'code-to-know-web\.onrender\.com') {
  throw '[ISOLATION GUARD] Refusing to use Production static site origin for Staging.'
}

$PostgresPassEnc = $null
if (((-not $VerifyOnly) -and (-not $SeedOnly)) -or $ResetRuntimePassword) {
  $pgPrompt = if ($ResetRuntimePassword) {
    '4. Enter Supabase postgres password (hidden input, used ONLY to reset app_runtime password on Staging)'
  } else {
    '4. Enter Supabase postgres password (hidden input, used ONLY for prisma migrate deploy)'
  }
  $PostgresSec = Read-Host $pgPrompt -AsSecureString
  $PostgresPlain = (ConvertFrom-SecureStringPlain $PostgresSec).TrimEnd("`r", "`n")
  if ([string]::IsNullOrWhiteSpace($PostgresPlain)) {
    throw 'Supabase postgres password cannot be empty.'
  }
  $PostgresPassEnc = [Uri]::EscapeDataString($PostgresPlain)
  $PostgresPlain = $null
}

Push-Location $BackendDir
try {
  # Scrub any inherited stale DB credentials before assigning this session's Staging values
  Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
  Remove-Item Env:MIGRATION_DATABASE_URL -ErrorAction SilentlyContinue
  Remove-Item Env:NEW_APP_RUNTIME_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:STAGING_APP_RUNTIME_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:STAGING_AFTER_PASSWORD_RESET -ErrorAction SilentlyContinue

  $env:NODE_ENV = 'production'
  $env:STAGING_SUPABASE_PROJECT_REF = $StagingRef
  $env:STAGING_SUPABASE_POOLER_HOST = $PoolerHost
  $env:PGSSLROOTCERT = (Resolve-Path $CaCertPath).Path

  if ($VerifyOnly -or $SeedOnly) {
    $skipLabel = if ($SeedOnly) { '-SeedOnly mode' } else { '-VerifyOnly mode' }
    Write-Host "`n[$skipLabel] Skipping Prisma Migration and RLS SQL execution (no schema changes)." -ForegroundColor Cyan
  } else {
    $env:MIGRATION_DATABASE_URL = "postgresql://postgres.${StagingRef}:${PostgresPassEnc}@${PoolerHost}:5432/postgres?sslmode=verify-full&sslrootcert=certs/prod-supabase-ca.crt"

    Write-Host "`n[Step 1/4] Running Prisma Migrate Deploy & Status against Staging ($StagingRef)..." -ForegroundColor Yellow
    npx prisma migrate deploy
    if ($LASTEXITCODE -ne 0) { throw "prisma migrate deploy failed with exit code $LASTEXITCODE" }
    npx prisma migrate status
    if ($LASTEXITCODE -ne 0) { throw "prisma migrate status failed with exit code $LASTEXITCODE" }

    # Immediately scrub postgres superuser connection string from process memory
    Remove-Item Env:MIGRATION_DATABASE_URL -ErrorAction SilentlyContinue
    $PostgresPassEnc = $null

    Write-Host "`n[Step 2/4] Apply Least-Privilege RLS SQL in Supabase Dashboard SQL Editor:" -ForegroundColor Yellow
    Write-Host "  File: $RlsSqlPath"
    Write-Host "  Replace <STRONG_MIGRATION_PASSWORD> & <STRONG_RUNTIME_PASSWORD> in SQL Editor and click Run."
    Read-Host '  Press ENTER once the SQL Editor returns COMMIT with 0 errors' | Out-Null
  }

  $rtPrompt = if ($ResetRuntimePassword) {
    '5. Enter NEW strong app_runtime password (>=12 chars, hidden input)'
  } else {
    '5. Enter app_runtime password set in SQL Editor (hidden input)'
  }
  $RuntimeSec = Read-Host $rtPrompt -AsSecureString
  $RuntimePlain = (ConvertFrom-SecureStringPlain $RuntimeSec).TrimEnd("`r", "`n")
  if ([string]::IsNullOrWhiteSpace($RuntimePlain)) {
    throw 'app_runtime password cannot be empty.'
  }
  if ($RuntimePlain -eq '<STRONG_RUNTIME_PASSWORD>') {
    throw 'Literal placeholder <STRONG_RUNTIME_PASSWORD> was entered. Set a real strong password in Staging SQL Editor first.'
  }

  if ($ResetRuntimePassword) {
    Write-Host "`n[-ResetRuntimePassword] Updating app_runtime password on Staging ($StagingRef) via strict TLS..." -ForegroundColor Yellow
    $env:MIGRATION_DATABASE_URL = "postgresql://postgres.${StagingRef}:${PostgresPassEnc}@${PoolerHost}:5432/postgres?sslmode=verify-full"
    $env:NEW_APP_RUNTIME_PASSWORD = $RuntimePlain
    try {
      npx tsx scripts/reset-staging-app-runtime-password.ts
      if ($LASTEXITCODE -ne 0) { throw 'reset-staging-app-runtime-password.ts failed' }
      $env:STAGING_AFTER_PASSWORD_RESET = '1'
    } finally {
      Remove-Item Env:MIGRATION_DATABASE_URL -ErrorAction SilentlyContinue
      Remove-Item Env:NEW_APP_RUNTIME_PASSWORD -ErrorAction SilentlyContinue
      $PostgresPassEnc = $null
    }
  }

  # Same-session in-memory credential handoff (STAGING-DB-VERIFY-04):
  # Pass exact raw password in-memory via STAGING_APP_RUNTIME_PASSWORD so verify-supabase-staging-db.ts
  # never suffers URL encoding drift or reads stale DATABASE_URL/backend/.env values.
  $RuntimePassEnc = [Uri]::EscapeDataString($RuntimePlain)
  $env:STAGING_APP_RUNTIME_PASSWORD = $RuntimePlain
  $RuntimePlain = $null

  $env:DATABASE_URL = "postgresql://app_runtime.${StagingRef}:${RuntimePassEnc}@${PoolerHost}:5432/postgres?sslmode=verify-full"
  $RuntimePassEnc = $null
  $env:CORS_ORIGIN = $StagingWebOrigin
  $env:FRONTEND_URL = $StagingWebOrigin
  $env:SESSION_SECRET = ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))

  if ($VerifyOnly -or $SchemaOnly) {
    Write-Host "`n[Step 3/4] Skipping Seeds and Admin account creation." -ForegroundColor Cyan
    Write-Host "`n[Step 4/4] Running 8-point zero-secret Staging DB Security & Schema Verification..." -ForegroundColor Green
    if ($SchemaOnly) {
      npm run verify:staging:db -- --schema-only
    } else {
      npm run verify:staging:db
    }
    if ($LASTEXITCODE -ne 0) { throw 'verify:staging:db failed' }
  } else {
    Write-Host "`n[Step 3/4] Running Staging Seeds as least-privilege app_runtime..." -ForegroundColor Yellow
    npx tsx prisma/seed.ts
    if ($LASTEXITCODE -ne 0) { throw 'prisma/seed.ts failed' }

    npm run seed:theory:staging
    if ($LASTEXITCODE -ne 0) { throw 'seed:theory:staging failed' }

    npm run seed:practical:staging
    if ($LASTEXITCODE -ne 0) { throw 'seed:practical:staging failed' }

    Write-Host "`nCreating initial Staging ADMIN account via create-admin.ts (hidden password input)..." -ForegroundColor Yellow
    $AdminEmail = (Read-Host '6. Enter Staging Admin Email (e.g. admin.staging@codetoknow.edu)').Trim()
    if ([string]::IsNullOrWhiteSpace($AdminEmail) -or (-not $AdminEmail.Contains('@'))) {
      throw 'Invalid Staging Admin Email.'
    }
    $AdminName = (Read-Host '7. Enter Staging Admin Display Name [default: Staging Admin]').Trim()
    if ([string]::IsNullOrWhiteSpace($AdminName)) { $AdminName = 'Staging Admin' }
    $AdminPassSec = Read-Host '8. Enter Staging Admin Password (>=8 chars, hidden input)' -AsSecureString
    $AdminPassPlain = (ConvertFrom-SecureStringPlain $AdminPassSec).TrimEnd("`r", "`n")
    if ($AdminPassPlain.Length -lt 8) {
      throw 'Staging Admin Password must be at least 8 characters.'
    }
    $env:ADMIN_EMAIL = $AdminEmail
    $env:ADMIN_NAME = $AdminName
    $env:ADMIN_PASSWORD = $AdminPassPlain
    $AdminPassPlain = $null
    try {
      npx tsx scripts/create-admin.ts
      if ($LASTEXITCODE -ne 0) { throw 'create-admin.ts failed' }
    } finally {
      Remove-Item Env:ADMIN_EMAIL -ErrorAction SilentlyContinue
      Remove-Item Env:ADMIN_NAME -ErrorAction SilentlyContinue
      Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
    }

    Write-Host "`n[Step 4/4] Running 8-point zero-secret Staging DB Verification..." -ForegroundColor Green
    npm run verify:staging:db
    if ($LASTEXITCODE -ne 0) { throw 'verify:staging:db failed' }
  }

  Write-Host "`nDONE! Supabase Staging ($StagingRef) is migrated, RLS-hardened, seeded, and verified." -ForegroundColor Green
} finally {
  Pop-Location
  Remove-Item Env:ADMIN_EMAIL -ErrorAction SilentlyContinue
  Remove-Item Env:ADMIN_NAME -ErrorAction SilentlyContinue
  Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:MIGRATION_DATABASE_URL -ErrorAction SilentlyContinue
  Remove-Item Env:NEW_APP_RUNTIME_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:STAGING_APP_RUNTIME_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:STAGING_AFTER_PASSWORD_RESET -ErrorAction SilentlyContinue
  Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
  Remove-Item Env:SESSION_SECRET -ErrorAction SilentlyContinue
  Remove-Item Env:PGSSLROOTCERT -ErrorAction SilentlyContinue
  Remove-Item Env:CORS_ORIGIN -ErrorAction SilentlyContinue
  Remove-Item Env:FRONTEND_URL -ErrorAction SilentlyContinue
  Remove-Item Env:STAGING_SUPABASE_PROJECT_REF -ErrorAction SilentlyContinue
  Remove-Item Env:STAGING_SUPABASE_POOLER_HOST -ErrorAction SilentlyContinue
  Remove-Item Env:NODE_ENV -ErrorAction SilentlyContinue
}
