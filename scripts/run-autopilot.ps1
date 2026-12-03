#requires -Version 7
<#
.SYNOPSIS
  Lokaler 1-Klick-Autopilot fuer ai-agents-factory (Build, alle Tests, Release-Preflight, Hygiene & Report).
.DESCRIPTION
  Fuehrt deterministisch ohne destruktive Git-Aktionen den kompletten Factory-Doctor aus
  und schreibt frische Berichte nach artifacts/factory-health.md und artifacts/factory-health.json.
  Eignet sich sowohl fuer den manuellen Start als auch fuer Windows-Aufgabenplanung.
#>
param(
  [switch]$SkipBuild,
  [switch]$JsonOnly
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$OutputEncoding = [Text.Encoding]::UTF8

$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
  $argsList = @("scripts/factory-doctor.mjs", "--write-report")
  if (-not $SkipBuild) { $argsList += "--with-build" }
  if ($JsonOnly) { $argsList += "--json" }

  & node @argsList
  $code = $LASTEXITCODE
  if (-not $JsonOnly) {
    Write-Host "`nBericht gespeichert unter: $(Join-Path $root 'artifacts\factory-health.md')" -ForegroundColor Cyan
  }
  exit $code
} finally {
  Pop-Location
}
