$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "⚡ Synchronisiere neueste agyHQ Pixel-10a Assets nach Android..." -ForegroundColor Cyan
node scripts/sync-android.mjs

# Bevorzuge JDK 17 (kompatibel mit Gradle 8.2.1 / AGP 8.2.2) und ueberschreibe veraltetes JAVA_HOME
$jdk17 = Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory -Filter "jdk-17*" -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
if ($jdk17) {
  $env:JAVA_HOME = $jdk17.FullName
  $env:Path = "$($jdk17.FullName)\bin;$env:Path"
} elseif (-not ($env:JAVA_HOME -and (Test-Path $env:JAVA_HOME))) {
  throw "Kein gueltiges JDK 17 gefunden (aktuelles JAVA_HOME='$env:JAVA_HOME')."
}

$sdkDir = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "Android\Sdk" } else { "" }
if ($sdkDir -and (Test-Path $sdkDir)) {
  $escaped = $sdkDir.Replace("\", "\\")
  Set-Content -Path (Join-Path $PSScriptRoot "android\local.properties") -Value "sdk.dir=$escaped" -Encoding UTF8
}

Push-Location (Join-Path $PSScriptRoot "android")
try {
  .\gradlew.bat assembleDebug --no-daemon
  if ($LASTEXITCODE -ne 0) {
    throw "Gradle-Build fehlgeschlagen (Exit-Code $LASTEXITCODE)."
  }
  $apkPath = Join-Path $PSScriptRoot "android\app\build\outputs\apk\debug\app-debug.apk"
  $targetApk = Join-Path $PSScriptRoot "agyHQ-pixel-10a.apk"
  if (Test-Path $apkPath) {
    Copy-Item $apkPath $targetApk -Force
    $sizeKb = [Math]::Round((Get-Item $targetApk).Length / 1KB, 1)
    Write-Host "✅ APK bereit fürs Google Pixel 10a (Obsidian, 128 GB, $sizeKb KB): $targetApk" -ForegroundColor Green
  }
} finally {
  Pop-Location
}
