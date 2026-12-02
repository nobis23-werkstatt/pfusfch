#requires -Version 7
param(
  [Parameter(Mandatory)][string]$Aufgabe,
  # Höchstzahl der Verbesserungsrunden für die Eingabe. 0 schaltet die Verbesserung ab.
  [ValidateRange(0, 10)][int]$MaxRunden = 3
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$OutputEncoding = [Text.Encoding]::UTF8
$log = Join-Path $PWD "orchestra-$(Get-Date -f yyyyMMdd-HHmmss).md"

function Ask([string]$agent, [string]$prompt, [string]$schritt = '') {
  $tmp = New-TemporaryFile
  Set-Content $tmp $prompt -Encoding utf8
  Write-Host ">> $agent denkt... $schritt" -ForegroundColor Cyan
  $global:LASTEXITCODE = 0
  try {
    switch ($agent) {
      'claude' { $out = Get-Content $tmp -Raw | claude -p }
      'agy'    { $out = agy -p (Get-Content $tmp -Raw) }
      'grok'   { $out = grok --no-auto-update --prompt-file $tmp }
      default  { throw "Unbekannter Agent: $agent" }
    }
  } finally {
    Remove-Item $tmp -ErrorAction SilentlyContinue
  }
  if ($LASTEXITCODE -ne 0) { throw "${agent}: Exit-Code $LASTEXITCODE" }
  $text = ($out -join "`n").Trim()
  if (-not $text) { throw "$agent hat leer geantwortet" }
  $titel = if ($schritt) { "$agent – $schritt" } else { $agent }
  Add-Content $log "## $titel`n$text`n" -Encoding utf8
  return $text
}

# Vergleichsform: Leerraum und Groß-/Kleinschreibung zählen nicht als Änderung.
function Normal([string]$s) { ($s -replace '\s+', ' ').Trim().ToLowerInvariant() }

# Verbessert die Eingabe rekursiv. Endkriterien, das erste zutreffende beendet:
#   1. Urteil    – der Prüfer meldet "STATUS: FERTIG" (alle fünf Kriterien erfüllt)
#   2. Fixpunkt  – die neue Fassung gleicht der vorherigen
#   3. Budget    – $MaxRunden erreicht
function Verbessere([string]$text, [int]$runde = 1) {
  if ($runde -gt $MaxRunden) {
    Write-Host "Eingabe: Rundengrenze ($MaxRunden) erreicht." -ForegroundColor Yellow
    return $text
  }
  $antwort = Ask 'claude' @"
Du schärfst eine Aufgabenstellung für andere KI-Agenten. Löse die Aufgabe NICHT.

Die Aufgabe ist fertig, wenn alle fünf Kriterien erfüllt sind:
1. Ziel: Das gewünschte Ergebnis steht in einem Satz da.
2. Umfang: Klar ist, was dazugehört und was nicht.
3. Abnahme: Es gibt mindestens ein prüfbares Kriterium, an dem man "erledigt" erkennt.
4. Eindeutigkeit: Kein Begriff lässt zwei sinnvolle Lesarten zu.
5. Ausgabe: Form und Umfang der erwarteten Antwort sind genannt.

Regeln:
- Bewahre die Absicht. Erfinde keine Fakten. Was du ergänzen musst, kennzeichne als "Annahme:".
- Ändere nur, was ein Kriterium verletzt. Formuliere nichts um, das schon passt.

Antwortformat, strikt:
- Sind alle fünf Kriterien erfüllt, antworte nur mit: STATUS: FERTIG
- Sonst: erste Zeile "STATUS: WEITER", danach ausschließlich die verbesserte Aufgabe.

Aufgabe:
$text
"@ "Eingabe verbessern, Runde $runde"

  if ($antwort -match '^\s*STATUS:\s*FERTIG') {
    Write-Host "Eingabe: fertig nach Runde $runde (Urteil)." -ForegroundColor Green
    return $text
  }
  $neu = ($antwort -replace '^\s*STATUS:\s*WEITER[^\n]*\n?', '').Trim()
  if (-not $neu -or (Normal $neu) -eq (Normal $text)) {
    Write-Host "Eingabe: fertig nach Runde $runde (Fixpunkt)." -ForegroundColor Green
    return $text
  }
  return Verbessere $neu ($runde + 1)
}

Add-Content $log "# Orchestra`n`n## Eingabe (original)`n$Aufgabe`n" -Encoding utf8
$Aufgabe = Verbessere $Aufgabe
Add-Content $log "## Eingabe (verwendet)`n$Aufgabe`n" -Encoding utf8

$entwurf = Ask 'claude' "Löse diese Aufgabe:`n$Aufgabe" 'Entwurf'
$kritik  = Ask 'grok'   "Du bist Syzygos, der Skeptiker. Finde Fehler, Lücken und Schönfärberei.`nAufgabe: $Aufgabe`n`nEntwurf:`n$entwurf" 'Kritik'
$pruef   = Ask 'agy'    "Prüfe unabhängig: Welche Kritikpunkte sind berechtigt, welche nicht? Begründe kurz.`n`nAufgabe: $Aufgabe`n`nEntwurf:`n$entwurf`n`nKritik:`n$kritik" 'Prüfung'
$final   = Ask 'claude' "Überarbeite den Entwurf. Übernimm nur Kritik, die die Prüfung bestätigt.`n`nAufgabe: $Aufgabe`n`nEntwurf:`n$entwurf`n`nKritik:`n$kritik`n`nPrüfung:`n$pruef" 'Endfassung'

Write-Host "`n===== ERGEBNIS =====" -ForegroundColor Green
$final
Write-Host "`nProtokoll: $log"
