$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "Synchronisiere Wonder Engine Assets nach Android..." -ForegroundColor Cyan
node scripts/sync-android.mjs

# Bevorzuge JDK 17 (kompatibel mit Gradle 8.2.1 / AGP 8.2.2)
$jdk17 = Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory -Filter "jdk-17*" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($jdk17) {
  $env:JAVA_HOME = $jdk17.FullName
  $env:Path = "$($jdk17.FullName)\bin;$env:Path"
}

$sdkDir = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } elseif ($env:LOCALAPPDATA) { Join-Path $env:LOCALAPPDATA "Android\Sdk" } else { "" }
if ($sdkDir -and (Test-Path $sdkDir)) {
  $escaped = $sdkDir.Replace("\", "\\")
  Set-Content -Path (Join-Path $PSScriptRoot "android\local.properties") -Value "sdk.dir=$escaped" -Encoding UTF8
}

Push-Location (Join-Path $PSScriptRoot "android")
try {
  .\gradlew.bat assembleDebug
  $apkPath = Join-Path $PSScriptRoot "android\app\build\outputs\apk\debug\app-debug.apk"
  $targetApk = Join-Path $PSScriptRoot "wonder-engine-pixel-10a.apk"
  if (Test-Path $apkPath) {
    Copy-Item $apkPath $targetApk -Force
    $sizeKb = [Math]::Round((Get-Item $targetApk).Length / 1KB, 1)
    Write-Host "APK bereit fuers Google Pixel 10a ($sizeKb KB): $targetApk" -ForegroundColor Green
  }
} finally {
  Pop-Location
}
