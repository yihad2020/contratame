[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string]$ArchivePath
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$resolvedArchive = (Resolve-Path -LiteralPath $ArchivePath).Path
$temporaryRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("contratame-backup-verify-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $temporaryRoot | Out-Null

try {
    Expand-Archive -LiteralPath $resolvedArchive -DestinationPath $temporaryRoot
    $manifestPath = Join-Path $temporaryRoot 'manifest.json'
    if (-not (Test-Path -LiteralPath $manifestPath)) {
        throw 'manifest.json is missing.'
    }

    $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    if ($manifest.format_version -ne 1 -or $manifest.project -ne 'contratame') {
        throw 'Unsupported or unrelated backup manifest.'
    }
    if ($manifest.mode -notin @('full', 'incremental')) {
        throw 'Unsupported backup mode.'
    }

    foreach ($file in $manifest.files) {
        if ([System.IO.Path]::GetFileName($file.name) -ne $file.name) {
            throw "Unsafe archive file name: $($file.name)"
        }
        $filePath = Join-Path $temporaryRoot $file.name
        if (-not (Test-Path -LiteralPath $filePath)) {
            throw "Backup payload is missing: $($file.name)"
        }
        $actualHash = (Get-FileHash -LiteralPath $filePath -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($actualHash -ne $file.sha256) {
            throw "SHA-256 mismatch: $($file.name)"
        }
        if ((Get-Item -LiteralPath $filePath).Length -ne $file.bytes) {
            throw "Size mismatch: $($file.name)"
        }
    }

    Write-Output "VALID: $resolvedArchive"
}
finally {
    if (Test-Path -LiteralPath $temporaryRoot) {
        $resolvedTemporary = (Resolve-Path -LiteralPath $temporaryRoot).Path
        $systemTemporary = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
        if (-not $resolvedTemporary.StartsWith($systemTemporary, [System.StringComparison]::OrdinalIgnoreCase)) {
            throw 'Refusing to remove a verification directory outside the system temporary directory.'
        }
        Remove-Item -LiteralPath $resolvedTemporary -Recurse -Force
    }
}
