[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Full', 'Incremental')]
    [string]$Mode,

    [string]$DatabaseUrl = $env:SUPABASE_DB_URL,

    [string]$ProjectRef = $env:SUPABASE_PROJECT_REF,

    [string]$OutputRoot = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) '.backups'),

    [ValidateRange(1, 168)]
    [int]$IncrementalWindowHours = 48
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

if ([string]::IsNullOrWhiteSpace($DatabaseUrl) -and [string]::IsNullOrWhiteSpace($ProjectRef)) {
    throw 'Set SUPABASE_PROJECT_REF with SUPABASE_ACCESS_TOKEN, or set SUPABASE_DB_URL.'
}

function Assert-Command {
    param([Parameter(Mandatory)][string]$Name)
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Required command not found: $Name"
    }
}

function Get-SupabaseInvocation {
    if (Get-Command 'supabase' -ErrorAction SilentlyContinue) {
        return [pscustomobject]@{ Command = 'supabase'; Prefix = @() }
    }
    if (Get-Command 'npx' -ErrorAction SilentlyContinue) {
        return [pscustomobject]@{ Command = 'npx'; Prefix = @('--yes', 'supabase@latest') }
    }
    throw 'Required command not found: install Supabase CLI or provide npx.'
}

function Invoke-NativeCommand {
    param(
        [Parameter(Mandatory)][string]$Command,
        [Parameter(Mandatory)][string[]]$Arguments
    )

    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Command exited with code $LASTEXITCODE"
    }
}

function Get-FileDescriptor {
    param([Parameter(Mandatory)][string]$Path)
    $item = Get-Item -LiteralPath $Path
    [ordered]@{
        name = $item.Name
        bytes = $item.Length
        sha256 = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    }
}

function Remove-ExpiredArchives {
    param(
        [Parameter(Mandatory)][string]$Prefix,
        [Parameter(Mandatory)][int]$RetentionDays
    )

    $cutoff = (Get-Date).ToUniversalTime().AddDays(-$RetentionDays)
    Get-ChildItem -LiteralPath $OutputRoot -File -Filter "$Prefix-*.zip" |
        Where-Object { $_.LastWriteTimeUtc -lt $cutoff } |
        ForEach-Object { Remove-Item -LiteralPath $_.FullName -Force }
}

$timestamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
New-Item -ItemType Directory -Path $OutputRoot -Force | Out-Null
$resolvedOutput = (Resolve-Path -LiteralPath $OutputRoot).Path
$workingDirectory = Join-Path $resolvedOutput ".working-$($Mode.ToLowerInvariant())-$timestamp"
New-Item -ItemType Directory -Path $workingDirectory -Force | Out-Null

try {
    $supabase = Get-SupabaseInvocation
    $remoteTarget = if (-not [string]::IsNullOrWhiteSpace($DatabaseUrl)) {
        "--remote=$DatabaseUrl"
    }
    else {
        "--remote=$ProjectRef"
    }

    if ($Mode -eq 'Full') {
        $rolesPath = Join-Path $workingDirectory 'roles.sql'
        $schemaPath = Join-Path $workingDirectory 'schema.sql'
        $dataPath = Join-Path $workingDirectory 'data.sql'

        Invoke-NativeCommand $supabase.Command ($supabase.Prefix + @('db', 'dump', $remoteTarget, '--file', $rolesPath, '--role-only'))
        Invoke-NativeCommand $supabase.Command ($supabase.Prefix + @('db', 'dump', $remoteTarget, '--file', $schemaPath))
        Invoke-NativeCommand $supabase.Command ($supabase.Prefix + @('db', 'dump', $remoteTarget, '--file', $dataPath, '--data-only', '--use-copy'))

        $files = @(
            Get-FileDescriptor $rolesPath
            Get-FileDescriptor $schemaPath
            Get-FileDescriptor $dataPath
        )
        $retentionDays = 56
        $prefix = 'full'
    }
    else {
        $journalPath = Join-Path $workingDirectory 'change-journal.json'
        $queryPath = Join-Path $workingDirectory 'incremental-query.sql'
        $sql = @"
select id, occurred_at, transaction_id, schema_name, table_name, operation,
       row_pk, old_row, new_row, actor_user_id, request_role
from backup.change_journal
where occurred_at >= now() - interval '$IncrementalWindowHours hours'
order by id;
"@
        $sql | Set-Content -LiteralPath $queryPath -Encoding utf8
        $queryArguments = $supabase.Prefix + @(
            'db', 'query', $remoteTarget, '--read-only', '--output-format', 'json', '--file', $queryPath
        )
        $queryOutput = @(& $supabase.Command @queryArguments)
        if ($LASTEXITCODE -ne 0) {
            throw "Supabase query exited with code $LASTEXITCODE. $($queryOutput -join ' ')"
        }
        $queryJson = $queryOutput -join [Environment]::NewLine
        # Preserve a one-row JSON array as an array; without -NoEnumerate,
        # PowerShell unwraps it into a single object.
        $queryResult = $queryJson | ConvertFrom-Json -NoEnumerate
        $rowsProperty = if ($null -ne $queryResult) {
            $queryResult.PSObject.Properties['rows']
        }
        else {
            $null
        }

        # Supabase CLI versions have returned both a top-level JSON array and
        # an object containing `rows`. Normalize both formats so scheduled
        # backups do not depend on one CLI response envelope.
        if ($null -ne $rowsProperty) {
            $journalRows = @($rowsProperty.Value)
        }
        elseif ($queryResult -is [System.Array]) {
            $journalRows = @($queryResult)
        }
        elseif ($queryJson.Trim() -eq '[]') {
            $journalRows = @()
        }
        else {
            throw "Supabase query returned an unsupported JSON structure. Top-level properties: $(@($queryResult.PSObject.Properties.Name) -join ', ')"
        }

        [ordered]@{ rows = $journalRows } |
            ConvertTo-Json -Depth 20 |
            Set-Content -LiteralPath $journalPath -Encoding utf8
        Remove-Item -LiteralPath $queryPath -Force

        $files = @(Get-FileDescriptor $journalPath)
        $retentionDays = 30
        $prefix = 'incremental'
    }

    $manifest = [ordered]@{
        format_version = 1
        project = 'contratame'
        mode = $Mode.ToLowerInvariant()
        created_at_utc = (Get-Date).ToUniversalTime().ToString('o')
        incremental_window_hours = if ($Mode -eq 'Incremental') { $IncrementalWindowHours } else { $null }
        retention_days = $retentionDays
        files = $files
        notes = @(
            'The transaction journal is a logical application backup, not WAL/PITR.',
            'Supabase Storage object binaries require a separate file backup.'
        )
    }
    $manifestPath = Join-Path $workingDirectory 'manifest.json'
    $manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $manifestPath -Encoding utf8

    $archivePath = Join-Path $resolvedOutput "$prefix-$timestamp.zip"
    Compress-Archive -Path (Join-Path $workingDirectory '*') -DestinationPath $archivePath -CompressionLevel Optimal
    if (-not (Test-Path -LiteralPath $archivePath) -or (Get-Item -LiteralPath $archivePath).Length -eq 0) {
        throw 'Backup archive was not created or is empty.'
    }

    Remove-ExpiredArchives -Prefix $prefix -RetentionDays $retentionDays
    Write-Output $archivePath
}
finally {
    if (Test-Path -LiteralPath $workingDirectory) {
        $resolvedWorking = (Resolve-Path -LiteralPath $workingDirectory).Path
        if (-not $resolvedWorking.StartsWith($resolvedOutput, [System.StringComparison]::OrdinalIgnoreCase)) {
            throw 'Refusing to remove a working directory outside the backup output root.'
        }
        Remove-Item -LiteralPath $resolvedWorking -Recurse -Force
    }
}
