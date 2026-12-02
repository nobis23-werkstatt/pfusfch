param(
  [int]$Port = 4747
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "⚡ Baue agyHQ v2.0 (Google Pixel 10a Obsidian Edition)..." -ForegroundColor Cyan
node scripts/sync-android.mjs

if ($env:ANTIGRAVITY_LS_ADDRESS -and $env:ANTIGRAVITY_CSRF_TOKEN) {
  node bridge/sync-env.mjs
}

$env:AGYHQ_PORT = "$Port"
Write-Host "🚀 Starte agyHQ Bridge für Google Pixel 10a auf Port $Port..." -ForegroundColor Green
node bridge/server.mjs
