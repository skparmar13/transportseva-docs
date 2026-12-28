[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidatePattern('^transportseva_restore_verify_[0-9]{8}_[0-9]{6}$')]
    [string]$TargetDatabase,
    [string]$ApiRoot = 'C:\laragon\www\ts\transportseva-api'
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$cache = (Resolve-Path -LiteralPath (Join-Path $ApiRoot '.phpunit.cache')).Path
$source = Join-Path $cache 'release-browser-files\framework\testing\booking-browser'
$destination = Join-Path $cache $TargetDatabase
if (Test-Path -LiteralPath $destination) { throw 'Recovery directory already exists.' }
if (!(Test-Path -LiteralPath (Join-Path $PSScriptRoot "..\.local-backups\$TargetDatabase.sql"))) {
    throw 'Expected a matching local dump from the database drill.'
}
if ((Get-Item -LiteralPath $source).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'Unexpected storage link.'
}
$items = @(Get-ChildItem -LiteralPath $source -Force -Recurse)
if ($items | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }) {
    throw 'Unexpected link in private files.'
}
$files = @($items | Where-Object { !$_.PSIsContainer })
if (!$files.Count) { throw 'No synthetic evidence found.' }
$private = Join-Path $destination 'private'
New-Item -ItemType Directory -Path $destination | Out-Null
foreach ($folder in 'app/private', 'framework/views', 'framework/cache/data', 'framework/sessions', 'logs') {
    New-Item -ItemType Directory -Path (Join-Path $destination "storage/$folder") -Force | Out-Null
}
Copy-Item -LiteralPath $source -Destination $private -Recurse -Force
$copies = @(Get-ChildItem -LiteralPath $private -Recurse -File -Force)
if ($copies.Count -ne $files.Count) { throw 'Restored inventory differs.' }
foreach ($file in $files) {
    $copy = Join-Path $private $file.FullName.Substring($source.Length + 1)
    if ((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath $copy).Hash) {
        throw 'Restored private file mismatch.'
    }
}
Write-Output "Verified $($copies.Count) synthetic private files using SHA-256."
