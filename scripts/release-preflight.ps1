param(
    [switch]$IncludeDatabase,
    [switch]$RequireSigning
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path -Parent $PSScriptRoot
$mobileRoot = Join-Path $repositoryRoot 'apps/mobile'
$adminRoot = Join-Path $repositoryRoot 'apps/admin'
$signingFile = Join-Path $mobileRoot 'android/release-signing.properties'
$failures = [System.Collections.Generic.List[string]]::new()

function Invoke-PreflightStep {
    param(
        [string]$Name,
        [scriptblock]$Action
    )

    Write-Host "`n==> $Name" -ForegroundColor Cyan
    try {
        $global:LASTEXITCODE = 0
        & $Action
        if ($LASTEXITCODE -ne 0) {
            throw "Command exited with code $LASTEXITCODE"
        }
        Write-Host "PASS: $Name" -ForegroundColor Green
    }
    catch {
        $script:failures.Add("${Name}: $($_.Exception.Message)")
        Write-Host "FAIL: $Name" -ForegroundColor Red
    }
}

function Test-ReleaseSigningFile {
    $requiredKeys = @(
        'CONTRATAME_UPLOAD_STORE_FILE',
        'CONTRATAME_UPLOAD_STORE_PASSWORD',
        'CONTRATAME_UPLOAD_KEY_ALIAS',
        'CONTRATAME_UPLOAD_KEY_PASSWORD'
    )

    if (-not (Test-Path -LiteralPath $signingFile)) {
        $environmentComplete = ($requiredKeys | Where-Object {
            [string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($_))
        }).Count -eq 0
        if ($environmentComplete) {
            Write-Host 'Signing credentials supplied through environment variables.' -ForegroundColor Green
            return
        }
        if ($RequireSigning) {
            throw 'Complete release-signing.properties or signing environment variables are required for the final signed artifact.'
        }
        Write-Host 'Signing credentials absent: unsigned release verification only.' -ForegroundColor Yellow
        return
    }

    $content = Get-Content -LiteralPath $signingFile -Raw
    foreach ($key in $requiredKeys) {
        if ($content -notmatch "(?m)^$([regex]::Escape($key))=.+$") {
            throw "Missing signing value: $key"
        }
    }
}

Push-Location $repositoryRoot
try {
    Invoke-PreflightStep 'Git diff integrity' { git diff --check }
    Invoke-PreflightStep 'Release signing configuration' { Test-ReleaseSigningFile }
    Invoke-PreflightStep 'No tracked signing secrets' {
        $trackedSensitiveFiles = @(git ls-files | Select-String -Pattern '(?i)(release-signing\.properties$|\.jks$|\.p12$|\.pem$)')
        if ($trackedSensitiveFiles.Count -gt 0) {
            throw "Tracked sensitive signing files: $($trackedSensitiveFiles -join ', ')"
        }
    }
    Invoke-PreflightStep 'Expo release signing plugin' { node scripts/verify-release-signing-plugin.js }
    Invoke-PreflightStep 'Mobile TypeScript' { npm --prefix $mobileRoot run typecheck }
    Invoke-PreflightStep 'Mobile ESLint' { npm --prefix $mobileRoot run lint }
    Invoke-PreflightStep 'Mobile Jest' { npm --prefix $mobileRoot run test:ci }
    Invoke-PreflightStep 'Admin TypeScript' { npm --prefix $adminRoot run typecheck }
    Invoke-PreflightStep 'Admin ESLint' { npm --prefix $adminRoot run lint }
    Invoke-PreflightStep 'Admin tests' { npm --prefix $adminRoot run test }
    Invoke-PreflightStep 'Admin production build' { npm --prefix $adminRoot run build }

    if ($IncludeDatabase) {
        Invoke-PreflightStep 'Supabase database tests' { npx supabase test db }
        Invoke-PreflightStep 'Supabase schema lint' { npx supabase db lint --schema public --schema private }
    }
}
finally {
    Pop-Location
}

Write-Host "`nRelease preflight summary" -ForegroundColor Cyan
if ($failures.Count -gt 0) {
    $failures | ForEach-Object { Write-Host "- $_" -ForegroundColor Red }
    exit 1
}

Write-Host 'All requested checks passed.' -ForegroundColor Green
exit 0
