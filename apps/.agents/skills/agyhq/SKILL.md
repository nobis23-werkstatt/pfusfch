---
name: agyhq
description: >-
  Runbook für die agyHQ v2.0 App (Google Pixel 10a Obsidian Edition, `apps/agyhq`):
  Web-Assets synchronisieren, schlanke Native-APK (`agyHQ-pixel-10a.apk`) mit JDK 17
  und passendem Android SDK bauen, per ADB installieren, lokale Bridge + QR-Code
  (WLAN & Tailscale Dual-SIM-Failover) starten, Live-Antigravity-LS koppeln und
  Tests/Audits prüfen. Nutzen bei „agyhq“, „agyHQ starten/bauen/installieren“,
  „Pixel-Bridge koppeln“ oder „agyHQ APK Fehler“.
---

# agyHQ v2.0 — Pixel 10a Build, Bridge & Deploy

Steuer- und Wartungs-Runbook für **agyHQ** (`apps/agyhq`, Paket-ID `dev.paul1064.agyhq`), maßgeschneidert auf das **Google Pixel 10a** (Obsidian `#000000`, Punch-Hole Safe-Area, Privacy-Folie High-Luminance & Schwarz-auf-Weiß-QR, Dual-SIM WLAN/Tailscale-Failover, 128-GB Storage-Guard).

<!-- INVARIANT START -->
## Invarianten

1. **JDK 17 erzwingen:** Gradle 8.2.1 / AGP 8.2.2 läuft ausschließlich mit Eclipse Adoptium **JDK 17** (`jdk-17*`), niemals mit JDK 25/27 oder veraltetem `JAVA_HOME`.
2. **SDK-Parität:** `compileSdk` und `targetSdk` in `apps/agyhq/android/app/build.gradle` müssen einer lokal unter `%LOCALAPPDATA%\Android\Sdk\platforms` installierten Plattform entsprechen (z. B. `android-36`).
3. **Fail-Fast vor ADB:** Niemals `adb install` nach fehlgeschlagenem Gradle-Lauf ausführen (`$LASTEXITCODE -ne 0` bricht den Build hart ab).
4. **Keine Geheimnisse leaken:** `.agyhq-runtime.json`, `adminToken` und `ANTIGRAVITY_CSRF_TOKEN` niemals in Commits, Logs, Prompts oder Skill-Dateien speichern.
<!-- INVARIANT END -->

## 1. Bridge & PWA starten (< 10 s, WLAN / Tailscale)

```powershell
cd apps/agyhq
.\Start-AgyHQ.ps1
```

- Synchronisiert automatisch die 11 Web-Assets nach `dist/` und `android/app/src/main/assets/public`.
- Startet die Bridge auf Port `4747` (`-Port <n>` optional) und gibt Heim-WLAN-Link, Tailscale-Dual-SIM-Fallback, `agyhq://pair?...`-Deep-Link und einen kontrastreichen Terminal-QR-Code für die Pixel-Kamera aus.
- **Live-Antigravity-Kopplung:** Falls `LS-Status: DEMO/QUEUE` erscheint, einmalig aus einem aktiven Antigravity-Terminal (mit gesetzten `ANTIGRAVITY_LS_ADDRESS` & `ANTIGRAVITY_CSRF_TOKEN`) ausführen:
  ```powershell
  npm run sync:ls
  ```

## 2. Native APK bauen (`agyHQ-pixel-10a.apk`)

```powershell
cd apps/agyhq
.\Build-AgyHQ-APK.ps1
```

Was das Skript sicherstellt:
1. `node scripts/sync-android.mjs` baut `dist/` und kopiert alle Assets in den Android-Wrapper.
2. Wählt automatisch das neueste `C:\Program Files\Eclipse Adoptium\jdk-17*` als `JAVA_HOME`.
3. Schreibt `android/local.properties` aus `%ANDROID_HOME%` bzw. `%LOCALAPPDATA%\Android\Sdk`.
4. Baut mit `.\gradlew.bat assembleDebug --no-daemon` und kopiert nach `apps/agyhq/agyHQ-pixel-10a.apk` (~51 KB).

> **Agent-Hinweis (Windows-Sandbox):** Gradle-Wrapper-Locks unter `%USERPROFILE%\.gradle` und USB-Zugriffe über `adb.exe` erfordern Ausführung außerhalb der Sandbox (`BypassSandbox: true`).

## 3. Auf Google Pixel 10a per ADB installieren

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb devices
& $adb install -r "apps\agyhq\agyHQ-pixel-10a.apk"
```

Verifikation:
```powershell
& $adb shell pm list packages dev.paul1064.agyhq
```

## 4. Qualitätssicherung & Tests

Vor oder nach Änderungen an `apps/agyhq`:
```powershell
cd apps/agyhq
npm run cap:sync
npm test
npm run bench
```

## 5. Bekannte Fehlerbilder & Sofort-Fixes

| Symptom | Ursache | Fix |
|---|---|---|
| `ERROR: JAVA_HOME is set to an invalid directory` | Veraltete Windows-Umgebungsvariable nach JDK-Update | `Build-AgyHQ-APK.ps1` nutzt automatisch `jdk-17*`; dauerhaft: `[Environment]::SetEnvironmentVariable("JAVA_HOME", "<pfad-zu-jdk-17>", "User")` |
| `Failed to find target with hash string 'android-34'` | Lokal ist nur `android-36` installiert | `compileSdk` / `targetSdk` in `apps/agyhq/android/app/build.gradle` auf installierte Version aus `%LOCALAPPDATA%\Android\Sdk\platforms` setzen |
| `adb.exe: failed to stat .\agyHQ-pixel-10a.apk` | Gradle-Build ist vorher abgebrochen | Gradle-Ausgabe prüfen; erst nach `BUILD SUCCESSFUL` installieren |
| `LS-Status: DEMO/QUEUE` | `.agyhq-runtime.json` ohne aktive LS-Env-Vars | `npm run sync:ls` im Antigravity-Agent-Terminal ausführen |
