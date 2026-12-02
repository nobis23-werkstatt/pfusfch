import { DIAGNOSED_BOTTLENECKS, SALE_END_ISO, formatEurDe } from './catalog.mjs';
import { buildBufferCsv, buildFullLaunchpadSnapshot } from './campaigns.mjs';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function copyWidget(label, content, id) {
  return `
    <div class="copy-wrap">
      <div class="copy-bar">
        <span class="mono dim">${esc(label)}</span>
        <button type="button" class="cbtn" data-copy-target="${esc(id)}">Kopieren</button>
      </div>
      <textarea id="${esc(id)}" class="copy-area" readonly rows="${Math.min(10, Math.max(2, String(content).split('\n').length))}">${esc(content)}</textarea>
    </div>`;
}

export function renderLaunchpadHtml() {
  const snap = buildFullLaunchpadSnapshot();
  const csvContent = buildBufferCsv();
  let seq = 0;
  const nextId = (prefix) => `${prefix}-${++seq}`;

  const bottleneckCards = DIAGNOSED_BOTTLENECKS.map((b, i) => `
    <div class="card">
      <div class="card-top">
        <span class="mono badge ${b.fixStatus === 'FIXED_LOCALLY' ? 'ok' : 'warn'}">${esc(b.severity)}</span>
        <label class="chk"><input type="checkbox" data-step="leak-${i + 1}"> <span>Erledigt</span></label>
      </div>
      <h3>${i + 1}. ${esc(b.title)}</h3>
      <p class="dim-p">${esc(b.impact)}</p>
      <div class="next-step"><b>&lt; 2 Min. Schritt:</b> ${esc(b.actionUnder2Min)}</div>
    </div>
  `).join('\n');

  const bookRows = snap.books.map((b) => `
    <tr>
      <td><b>${esc(b.title)}</b>${b.starterPick ? ` <span class="pick">${esc(b.starterPick)}</span>` : ''}<div class="sub">${esc(b.subtitle)} · ${b.pages} S. · ${b.recipes} Rezepte</div></td>
      <td class="mono"><s>${esc(b.regularLabel)}</s> <b class="accent">${esc(b.saleLabel)}</b></td>
      <td>
        <div class="row-actions">
          <a class="abtn solid" href="${esc(b.autoDiscountUrl)}" target="_blank" rel="noopener">−70 % Link ↗</a>
          <button type="button" class="cbtn" data-copy-text="${esc(b.autoDiscountUrl)}">URL kopieren</button>
        </div>
      </td>
    </tr>
  `).join('\n');

  const bundleCards = snap.readyListings.map((item) => `
    <div class="card">
      <div class="card-top">
        <span class="mono badge ok">NEUES GUMROAD-PRODUKT · BEREIT</span>
        <span class="mono">Regulär ${esc(formatEurDe(item.regularPriceEur))} · −70 % = <b class="accent">${esc(formatEurDe(item.salePriceEur))}</b></span>
      </div>
      <h3>${esc(item.title)}</h3>
      <p class="dim-p">${esc(item.sourceAssetNote)}</p>
      <div class="meta-grid">
        <div><span class="mono dim">Wunsch-Slug:</span> <code>nobis23.gumroad.com/l/${esc(item.slug)}</code></div>
        <div><span class="mono dim">Tags:</span> <code>${esc(item.tags.join(', '))}</code></div>
      </div>
      ${copyWidget('Gumroad Beschreibung (HTML direkt einfügbar)', item.htmlDescription, nextId('gum-html'))}
      ${copyWidget('Text nach dem Kauf (Receipt)', item.receiptText, nextId('gum-rcpt'))}
    </div>
  `).join('\n');

  const scCards = snap.soundcloudProfiles.map((sc) => `
    <div class="card">
      <div class="card-top">
        <span class="mono badge ok">${esc(sc.name)} · ${sc.followers.toLocaleString('de-DE')} Follower</span>
        <a class="abtn" href="${esc(sc.url)}" target="_blank" rel="noopener">Profil öffnen ↗</a>
      </div>
      <h3>SoundCloud-Brücke: @${esc(sc.handle)}</h3>
      ${copyWidget(`Empfohlene Bio für @${sc.handle} (${sc.recommendedBioDe.length} Zeichen)`, sc.recommendedBioDe, nextId('sc-bio'))}
      <div class="sub-list">
        <div class="mono dim" style="margin-bottom:6px">Profil-Weblinks (manuell in SoundCloud eintragen):</div>
        ${sc.recommendedWebLinks.map((w) => `
          <div class="kv-row">
            <span><b>${esc(w.label)}</b> — <code>${esc(w.url)}</code></span>
            <button type="button" class="cbtn" data-copy-text="${esc(w.url)}">Link kopieren</button>
          </div>
        `).join('')}
      </div>
      ${sc.topTracks.length ? `
        <div class="sub-list" style="margin-top:14px">
          <div class="mono dim" style="margin-bottom:6px">Track „Buy-Link“ (unter Track bearbeiten → Metadaten → Kaufen-Link):</div>
          ${sc.topTracks.map((t) => `
            <div class="kv-row">
              <span><b>${esc(t.title)}</b> (${t.plays.toLocaleString('de-DE')} Plays) → Button <em>„${esc(t.recommendedBuyTitle)}“</em></span>
              <div class="row-actions">
                <a class="abtn" href="${esc(t.url)}" target="_blank" rel="noopener">Track ↗</a>
                <button type="button" class="cbtn" data-copy-text="${esc(t.recommendedBuyUrl)}">Buy-URL kopieren</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `).join('\n');

  const spotifyReleaseCards = snap.spotifyReleases.map((rel) => `
    <div class="card">
      <div class="card-top">
        <span class="mono badge ok">LIVE AUF SPOTIFY · ${esc(rel.type)} · ${esc(rel.duration)}</span>
        <label class="chk"><input type="checkbox" data-step="sp-${esc(rel.id)}"> <span>Gepitcht / geteilt</span></label>
      </div>
      <h3>${esc(rel.artist)} – ${esc(rel.title)}</h3>
      <p class="dim-p">${esc(rel.angle)}${rel.upc ? ` (UPC: ${esc(rel.upc)})` : ''}</p>
      <div class="row-actions" style="margin:12px 0">
        <a class="abtn solid" href="${esc(rel.albumUrl)}" target="_blank" rel="noopener">Spotify Release ↗</a>
        <a class="abtn" href="${esc(rel.artistUrl)}" target="_blank" rel="noopener">Artist-Profil ↗</a>
        ${rel.appleMusicUrl ? `<a class="abtn" href="${esc(rel.appleMusicUrl)}" target="_blank" rel="noopener">Apple Music ↗</a>` : ''}
        <button type="button" class="cbtn" data-copy-text="${esc(rel.albumUrl)}">Spotify-URL kopieren</button>
      </div>
      <div class="sub-list">
        ${rel.tracks.map((t) => `
          <div class="kv-row">
            <span>${esc(t.title)} <span class="mono dim">(${esc(t.duration)})</span></span>
            <button type="button" class="cbtn" data-copy-text="${esc(t.url)}">Track-Link</button>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('\n');

  const pitchCards = snap.spotifyEditorialPitches.map((p) => `
    <div class="card">
      <div class="card-top">
        <span class="mono badge ok">${p.text.length}/500 ZEICHEN GEPRÜFT</span>
        <span class="mono dim">${esc(p.target)}</span>
      </div>
      <h3>${esc(p.track)}</h3>
      ${copyWidget('Fertiger Pitch-Text (<= 500 Zeichen)', p.text, nextId('sp-pitch'))}
    </div>
  `).join('\n');

  const radioCards = Object.entries(snap.xCampaign.emails).map(([key, mail]) => `
    <div class="card">
      <div class="card-top">
        <span class="mono badge ok">ÖSTERREICH-RADIO · PASSENDER SENDER</span>
        <a class="abtn solid" href="${esc(mail.mailtoUrl)}">1-Klick Mail-Entwurf öffnen ✉</a>
      </div>
      <h3>An: ${esc(mail.to)}</h3>
      <p class="dim-p"><b>Betreff:</b> ${esc(mail.subject)}</p>
      ${copyWidget(`E-Mail-Text (${key})`, mail.body, nextId('radio-mail'))}
    </div>
  `).join('\n');

  const xThreadCards = Object.entries(snap.xCampaign.threads).map(([key, t]) => `
    <div class="card">
      <div class="card-top">
        <span class="mono badge ok">X-SEO ${t.posts[0].seo.score}/100 (${esc(t.posts[0].seo.grade)}) · 0,00 € WEB-INTENT</span>
        <label class="chk"><input type="checkbox" data-step="x-${esc(key)}"> <span>Gepostet</span></label>
      </div>
      <h3>${esc(t.title)}</h3>
      <p class="dim-p">${esc(t.goal)}</p>
      ${t.posts.map((p) => {
        const postBoxId = nextId('x-post');
        return `
        <div style="margin-top:12px">
          <div class="row-actions" style="margin-bottom:6px">
            <span class="mono dim">Post ${p.index}/2 (${esc(p.mode)} · ${p.seo.metrics.weightedLength}/280 gewichtete Zeichen)</span>
            ${p.intentUrl
              ? `<a class="abtn solid" href="${esc(p.intentUrl)}" target="_blank" rel="noopener">1. Hook auf X öffnen (0 €) ↗</a>`
              : `<span class="mono" style="color:var(--amber)">2. Im X-Fenster unten auf „+“ klicken &amp; einfügen – oder unten an Post-1-URL anhängen:</span>`}
          </div>
          ${copyWidget(`Post ${p.index}/2 Text`, p.text, postBoxId)}
          ${p.replyIntentUrlTemplate ? `
            <div class="row-actions" style="margin-top:6px">
              <input type="text" class="reply-id-input" data-template="${esc(p.replyIntentUrlTemplate)}" placeholder="Optional: Link oder ID von Post 1 einfügen (z. B. https://x.com/.../status/123...)" style="flex:1;min-width:220px;padding:6px 9px;background:#0a0a0a;border:1px solid var(--line);color:#fff;font-family:ui-monospace,Consolas,monospace;font-size:.75rem">
              <button type="button" class="abtn" data-open-reply="1">Als echte Thread-Antwort öffnen ↗</button>
            </div>
          ` : ''}
        </div>`;
      }).join('')}
    </div>
  `).join('\n');

  const communityCards = snap.communityPosts.map((c) => `
    <div class="card">
      <div class="card-top">
        <span class="mono badge ok">MEHRWERT-POST · KEIN SPAM</span>
        <label class="chk"><input type="checkbox" data-step="comm-${esc(c.id)}"> <span>Geteilt</span></label>
      </div>
      <h3>${esc(c.channel)}</h3>
      ${copyWidget('Titel / Hook', c.title, nextId('comm-title'))}
      ${copyWidget('Kompletter Beitrag zum Kopieren', c.body, nextId('comm-body'))}
    </div>
  `).join('\n');

  const spark = snap.sparkPlan;
  const sparkTierRows = spark.tiers.map((t) => `
    <tr>
      <td><b>${esc(t.label)}</b></td>
      <td class="mono">${esc(formatEurDe(t.grossEur))}</td>
      <td class="mono dim">−${esc(formatEurDe(t.feeDirectEur))}</td>
      <td class="mono"><b class="accent">${esc(formatEurDe(t.netDirectEur))}</b></td>
      <td class="mono">${t.unitsForPartner128.toLocaleString('de-DE')}×</td>
      <td class="mono">${t.unitsForFounders128.toLocaleString('de-DE')}×</td>
    </tr>
  `).join('\n');

  const sparkUpsellList = spark.checkoutUpsellPlaybook.map((tip) => `<li>${esc(tip)}</li>`).join('\n');

  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>NOBIS23 Growth &amp; Conversion Launchpad | Gumroad · Spotify · SoundCloud</title>
<style>
:root{
  --bg:#050505;--panel:#0e0e0e;--panel2:#141414;--line:#262626;--text:#f4f4f4;--dim:#9a9a9a;
  --orange:#ff6a1a;--green:#32d74b;--amber:#ffd60a;
  --spectrum:linear-gradient(90deg,#ff453a,#ff9f0a,#ffd60a,#a8e05f,#32d7c8,#0a84ff,#bf5af2);
}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.5}
.spectrum-bar{height:4px;background:var(--spectrum)}
.wrap{max-width:1180px;margin:0 auto;padding:0 22px}
.mono{font-family:ui-monospace,"Cascadia Code","Space Mono",Consolas,monospace;font-size:.75rem;text-transform:uppercase;letter-spacing:.09em}
.dim{color:var(--dim)}
.accent{color:var(--amber)}
header{padding:28px 0 22px;border-bottom:1px solid var(--line);background:#080808}
.top-row{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;flex-wrap:wrap}
h1{font-size:clamp(1.7rem,4vw,2.6rem);line-height:1.05;letter-spacing:-.02em;text-transform:uppercase}
h1 span{background:var(--spectrum);-webkit-background-clip:text;background-clip:text;color:transparent}
.kpi-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:12px;margin-top:20px}
.kpi{background:var(--panel);border:1px solid var(--line);padding:14px 16px}
.kpi .val{font-size:1.45rem;font-weight:800;margin-top:4px}
.tabs{display:flex;gap:8px;flex-wrap:wrap;padding:14px 0;border-bottom:1px solid var(--line);position:sticky;top:0;background:rgba(5,5,5,.94);backdrop-filter:blur(8px);z-index:20}
.tbtn{padding:10px 14px;background:var(--panel);border:1px solid var(--line);color:var(--dim);cursor:pointer;font-weight:700;font-size:.82rem;transition:.15s}
.tbtn:hover,.tbtn.active{border-color:#fff;color:#fff;background:#1a1a1a}
.pane{display:none;padding:28px 0 64px}
.pane.active{display:block}
.sec-title{font-size:1.35rem;text-transform:uppercase;margin-bottom:6px}
.sec-lead{color:#cfcfcf;margin-bottom:20px;max-width:820px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px}
.stack{display:grid;gap:16px}
.card{background:var(--panel);border:1px solid var(--line);padding:20px;position:relative}
.card::before{content:"";position:absolute;left:-1px;right:-1px;top:-1px;height:3px;background:var(--spectrum)}
.card-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}
.card h3{font-size:1.15rem;margin-bottom:8px}
.dim-p{color:#c8c8c8;font-size:.93rem;margin-bottom:10px}
.next-step{margin-top:10px;padding:10px 12px;background:#090909;border-left:3px solid var(--orange);font-size:.9rem}
.badge{padding:3px 8px;border:1px solid var(--line)}
.badge.ok{border-color:var(--green);color:var(--green)}
.badge.warn{border-color:var(--orange);color:var(--orange)}
.chk{display:inline-flex;align-items:center;gap:6px;font-size:.82rem;color:var(--dim);cursor:pointer}
.chk input{accent-color:var(--green);width:16px;height:16px;cursor:pointer}
.copy-wrap{margin-top:10px;border:1px solid var(--line);background:#070707}
.copy-bar{display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-bottom:1px solid var(--line);background:#101010}
.copy-area{width:100%;background:transparent;color:#eaeaea;border:0;padding:10px;font-family:ui-monospace,Consolas,monospace;font-size:.82rem;line-height:1.45;resize:vertical}
.cbtn,.abtn{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border:1px solid #555;background:#161616;color:#fff;font-family:ui-monospace,Consolas,monospace;font-size:.73rem;text-transform:uppercase;text-decoration:none;cursor:pointer;transition:.15s}
.cbtn:hover,.abtn:hover{border-color:#fff;background:#fff;color:#000}
.abtn.solid{background:#fff;color:#000;border-color:#fff;font-weight:700}
.abtn.solid:hover{background:transparent;color:#fff}
.row-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.sub-list{border-top:1px solid var(--line);padding-top:10px;margin-top:10px;display:grid;gap:8px}
.kv-row{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:6px 8px;background:#090909;border:1px solid #1d1d1d;font-size:.88rem}
.meta-grid{display:grid;gap:6px;font-size:.86rem;margin:8px 0}
code{background:#181818;padding:2px 6px;border:1px solid #2b2b2b;font-size:.82em}
table{width:100%;border-collapse:collapse;margin-top:14px;background:var(--panel)}
th,td{padding:12px 14px;border:1px solid var(--line);text-align:left;vertical-align:middle}
th{font-family:ui-monospace,Consolas,monospace;font-size:.74rem;text-transform:uppercase;color:var(--dim);background:#0a0a0a}
td .sub{color:var(--dim);font-size:.82rem;margin-top:2px}
.pick{display:inline-block;padding:2px 7px;background:var(--spectrum);color:#000;font-weight:700;font-size:.7rem;margin-left:6px;text-transform:uppercase}
.scam-alert{margin-top:20px;padding:16px 18px;border:1px solid #ff453a;background:#160707}
.progress-pill{padding:8px 14px;border:1px solid var(--line);background:var(--panel);font-size:.82rem}
</style>
</head>
<body>
<div class="spectrum-bar"></div>
<header>
  <div class="wrap">
    <div class="top-row">
      <div>
        <div class="mono dim">NOBIS23 · Widerspruch23 · MentalShift23 — Organische Konversions-Zentrale</div>
        <h1>Gumroad-Käufe &amp; <span>Spotify / SoundCloud Plays</span></h1>
      </div>
      <div class="progress-pill mono">
        <span id="sale-countdown">Sale-Timer lädt…</span> · Fortschritt: <b id="step-counter">0</b> abgehakt
      </div>
    </div>
    <div class="kpi-strip">
      <div class="kpi">
        <div class="mono dim">Gumroad Live-Katalog</div>
        <div class="val">${snap.totals.bookCount} Bücher</div>
        <div class="mono dim">ab 2,70 € mit ${esc(snap.discountCode)} (−70 %)</div>
      </div>
      <div class="kpi">
        <div class="mono dim">Komplett-Bundle Hebel</div>
        <div class="val">23,70 € / 42 €</div>
        <div class="mono dim">statt ${esc(formatEurDe(snap.totals.totalRegularEur))} Einzelkauf</div>
      </div>
      <div class="kpi">
        <div class="mono dim">Spotify Live-Katalog</div>
        <div class="val">6 Songs (2 Releases)</div>
        <div class="mono dim">Widerspruch23 + MentalShift23</div>
      </div>
      <div class="kpi">
        <div class="mono dim">SoundCloud Eigen-Reichweite</div>
        <div class="val">2.471 Follower</div>
        <div class="mono dim">20.457 Plays auf „Für Uns [162]“</div>
      </div>
    </div>
  </div>
</header>

<div class="wrap">
  <nav class="tabs" role="tablist">
    <button type="button" class="tbtn active" data-tab="leaks">1. Die 5 Bremsen lösen (Start)</button>
    <button type="button" class="tbtn" data-tab="gumroad">2. Gumroad (−70 % Links &amp; 3 neue Produkte)</button>
    <button type="button" class="tbtn" data-tab="soundcloud">3. SoundCloud (2.470-Follower-Brücke)</button>
    <button type="button" class="tbtn" data-tab="spotify">4. Spotify &amp; Österreich-Radio</button>
    <button type="button" class="tbtn" data-tab="campaigns">5. X (100/100), Buffer-CSV &amp; Community</button>
    <button type="button" class="tbtn" data-tab="spark">⚡ 6. RTX Spark 128 GB Plan</button>
  </nav>

  <!-- TAB 1: LEAKS -->
  <section class="pane active" id="tab-leaks">
    <h2 class="sec-title">5 gefundene Konversions-Bremsen – geordnet nach Sofort-Wirkung</h2>
    <p class="sec-lead">Alle 5 Punkte stammen direkt aus dem Live-Check deiner Seiten (<code>nobis23.gumroad.com</code>, <code>nobis23-werkstatt.netlify.app</code>, <code>mentalshift23.netlify.app</code>, Spotify &amp; SoundCloud). Keine Bots, keine Fake-Plays – nur geschlossene Lecks auf bestehendem Traffic.</p>
    <div class="stack">
      ${bottleneckCards}
    </div>
    <div class="card" style="margin-top:18px">
      <h3>HTML-Brücke für mentalshift23.netlify.app (ersetzt den alten feichtinger7.gumroad.com-Link)</h3>
      ${copyWidget('Fertiger Link-Block für mentalshift23.netlify.app', snap.mentalshiftPatch, nextId('ms-patch'))}
    </div>
  </section>

  <!-- TAB 2: GUMROAD -->
  <section class="pane" id="tab-gumroad">
    <h2 class="sec-title">Gumroad Katalog: Auto-Rabatt-URLs &amp; 3 sofort veröffentlichbare Zusatz-Produkte</h2>
    <p class="sec-lead">Geprüft im Checkout: Jeder Link mit <code>/${esc(snap.discountCode)}</code> zieht automatisch 70 % ab (z. B. Mix Kitchen 19 € → 5,70 € netto / 6,84 € inkl. USt.). Immer diese Direktlinks teilen statt der nackten Startseite!</p>

    <div class="stack" style="margin-bottom:28px">
      ${bundleCards}
    </div>

    <h3 class="sec-title" style="font-size:1.1rem">Alle 15 Live-Bücher mit voraktiviertem −70-%-Link</h3>
    <table>
      <thead>
        <tr><th>Buch</th><th>Cyber-Monday-Preis</th><th>Direktlink (mit Auto-Code)</th></tr>
      </thead>
      <tbody>
        ${bookRows}
      </tbody>
    </table>
  </section>

  <!-- TAB 3: SOUNDCLOUD -->
  <section class="pane" id="tab-soundcloud">
    <h2 class="sec-title">SoundCloud Eigen-Netzwerk: 2.471 echte Follower ohne 1 Cent Werbebudget aktivieren</h2>
    <p class="sec-lead">Du pflegst deine SoundCloud-Profile bewusst selbst – hier sind alle Bio-Texte und Track-„Buy-Links“ exakt vorbereitet. Wichtigster 0-€-Hebel: Logge dich kurz in <b>@mentalshift23</b> (1.656 Follower) und <b>@pcf23</b> (600 Follower) ein und klicke <b>Repost</b> auf <em>Für Uns [162]</em>, <em>Die Rache der Fraktale</em> und den <em>Yuga-I</em>-Teaser.</p>

    <div class="scam-alert">
      <div class="mono" style="color:#ff453a;font-weight:700">🛡️ SCAM-SCHUTZSCHILD (GEPRÜFT IN DEINEN SOUNDCLOUD-BENACHRICHTIGUNGEN)</div>
      <p style="margin-top:6px;font-size:.92rem">Die SoundCloud-Privatnachrichten von Accounts wie <b>„James S. Potter Potter“</b> und <b>„Afrin Akther“</b> (10+ Serien-PNs in 48 Std.) sind automatisierte Bezahl-Promo-Bots, die Fake-Streams verkaufen (führt bei Spotify/DistroKid zur Sperre!). <b>Keinesfalls antworten oder buchen – einfach löschen/blockieren.</b></p>
    </div>

    <div class="stack" style="margin-top:18px">
      ${scCards}
    </div>
  </section>

  <!-- TAB 4: SPOTIFY & RADIO -->
  <section class="pane" id="tab-spotify">
    <h2 class="sec-title">Spotify Releases, Editorial Pitches (&le; 500 Zeichen) &amp; passende Österreich-Radios</h2>
    <p class="sec-lead">Statt Schlager-/Volksmusik-Sendern (wie Radio U1) triffst du mit <b>ORF FM4 Soundpark / La Boum De Luxe</b> und <b>Radio FREIRAD 105.9 Innsbruck</b> Redaktionen, die elektronische Eigenproduktionen aus Tirol tatsächlich im Abend- und Nachtprogramm spielen.</p>

    <div class="grid" style="margin-bottom:22px">
      ${spotifyReleaseCards}
    </div>

    <h3 class="sec-title" style="font-size:1.1rem;margin-top:16px">1-Klick Radio-Vorstellungen (öffnet dein Mail-Programm fertig ausgefüllt, sendet nichts ungefragt)</h3>
    <div class="grid" style="margin-bottom:22px">
      ${radioCards}
    </div>

    <h3 class="sec-title" style="font-size:1.1rem;margin-top:16px">Geprüfte Spotify- &amp; Kuratoren-Pitches (exakt &le; 500 Zeichen)</h3>
    <div class="stack">
      ${pitchCards}
    </div>
  </section>

  <!-- TAB 5: CAMPAIGNS -->
  <section class="pane" id="tab-campaigns">
    <h2 class="sec-title">X Heavy-Ranker Threads (100/100 A+), Buffer-CSV &amp; Mehrwert-Posts</h2>
    <p class="sec-lead">Alle 8 X-Posts wurden maschinell gegen <code>twitter-text</code> v3 geprüft (Score 100/100 A+, 0 Link-Strafe im Hook-Post, Links sauber in der Selbst-Antwort, 0,00 € über Browser-Intent).</p>

    <div class="card" style="margin-bottom:22px">
      <div class="card-top">
        <span class="mono badge ok">BUFFER FREE · 6 FERTIGE POSTS ALS CSV</span>
        <button type="button" class="abtn solid" id="download-buffer-csv">buffer-schedule.csv herunterladen ↓</button>
      </div>
      <h3>Buffer-Zeitplan (Sonntag bis Wochenende: Cyber Monday + Spotify Nachfass)</h3>
      ${copyWidget('Buffer CSV (direkt importierbar oder einzeln kopierbar)', csvContent, nextId('buf-csv'))}
    </div>

    <h3 class="sec-title" style="font-size:1.1rem">1-Klick X-Threads (0,00 € im Browser)</h3>
    <div class="grid" style="margin-bottom:24px">
      ${xThreadCards}
    </div>

    <h3 class="sec-title" style="font-size:1.1rem">Value-First Community- &amp; Reels/Shorts-Vorlagen</h3>
    <div class="stack">
      ${communityCards}
    </div>
  </section>

  <!-- TAB 6: RTX SPARK 128 GB -->
  <section class="pane" id="tab-spark">
    <h2 class="sec-title">Operation RTX / DGX Spark Desktop 128 GB — Echte Netto-Kalkulation</h2>
    <p class="sec-lead">${esc(spark.feeFormula)}. Wer mit 2,70-€-Einzelbüchern auf 5.999 € spart, braucht knapp 3.800 Käufe – mit 42-€-Komplettpaket, 119-€-Studio-Vault und Checkout-Upsells schrumpft das Ziel auf eine realistische Produktleiter.</p>

    <div class="card" style="margin-bottom:22px">
      <div class="card-top">
        <span class="mono badge ok">INTERAKTIVER SPARK-128-GB-RECHNER · SPEICHERT LOKAL</span>
        <span class="mono dim" id="spark-status-badge">Ziel wird berechnet…</span>
      </div>
      <h3>Dein persönlicher Tilgungs-Mix (Brutto → Abzug → Echte Netto-Auszahlung)</h3>

      <div class="grid" style="margin-top:12px">
        <div class="sub-list" style="margin-top:0;border-top:0;padding-top:0">
          <label class="kv-row">
            <span><b>Zielgerät (128 GB Unified Memory)</b></span>
            <select id="spark-target-select" style="padding:6px 9px;background:#0a0a0a;border:1px solid var(--line);color:#fff;font-family:ui-monospace,Consolas,monospace;font-size:.8rem">
              <option value="5999">${esc(spark.targets.partner128.label)} – 5.999 €</option>
              <option value="8490">${esc(spark.targets.founders128.label)} – 8.490 €</option>
              <option value="4999.17">Partner 128 GB Netto (B2B / AT ohne 20 % USt.) – 4.999,17 €</option>
            </select>
          </label>
          <label class="kv-row">
            <span>Bereits im Spark-Topf (€ netto)</span>
            <input type="number" id="spark-seed-eur" min="0" step="10" value="0" style="width:110px;padding:6px 9px;background:#0a0a0a;border:1px solid var(--line);color:#fff;font-family:ui-monospace,Consolas,monospace">
          </label>
          <label class="kv-row">
            <span>Studio, MIDI &amp; AI Vault (119 € · netto 102,88 €)</span>
            <input type="number" class="spark-qty" data-price="119" min="0" step="1" value="22" style="width:90px;padding:6px 9px;background:#0a0a0a;border:1px solid var(--line);color:#fff;font-family:ui-monospace,Consolas,monospace">
          </label>
          <label class="kv-row">
            <span>Kitchen-Komplett-Paket (42 € · netto 35,81 €)</span>
            <input type="number" class="spark-qty" data-price="42" min="0" step="1" value="42" style="width:90px;padding:6px 9px;background:#0a0a0a;border:1px solid var(--line);color:#fff;font-family:ui-monospace,Consolas,monospace">
          </label>
          <label class="kv-row">
            <span>Antigravity Duo (24 € · netto 20,13 €)</span>
            <input type="number" class="spark-qty" data-price="24" min="0" step="1" value="30" style="width:90px;padding:6px 9px;background:#0a0a0a;border:1px solid var(--line);color:#fff;font-family:ui-monospace,Consolas,monospace">
          </label>
          <label class="kv-row">
            <span>Einzelbuch Regulär Ø (17 € · netto 14,04 €)</span>
            <input type="number" class="spark-qty" data-price="17" min="0" step="1" value="45" style="width:90px;padding:6px 9px;background:#0a0a0a;border:1px solid var(--line);color:#fff;font-family:ui-monospace,Consolas,monospace">
          </label>
          <label class="kv-row">
            <span>1:1 AI- &amp; Studio-Setup Paket (990 € · netto 861,52 €)</span>
            <input type="number" class="spark-qty" data-price="990" min="0" step="1" value="2" style="width:90px;padding:6px 9px;background:#0a0a0a;border:1px solid var(--line);color:#fff;font-family:ui-monospace,Consolas,monospace">
          </label>
        </div>

        <div class="kpi-strip" style="margin-top:0;align-content:start">
          <div class="kpi">
            <div class="mono dim">Brutto-Umsatz (Mix)</div>
            <div class="val" id="spark-gross-out">0,00 €</div>
          </div>
          <div class="kpi">
            <div class="mono dim">Gumroad + Stripe Abzug</div>
            <div class="val" style="color:var(--orange)" id="spark-fees-out">0,00 €</div>
          </div>
          <div class="kpi">
            <div class="mono dim">Netto im Topf (inkl. Start)</div>
            <div class="val" style="color:var(--green)" id="spark-net-out">0,00 €</div>
          </div>
          <div class="kpi">
            <div class="mono dim">Restbetrag bis Ziel</div>
            <div class="val accent" id="spark-rem-out">0,00 €</div>
          </div>
          <div class="kpi" style="grid-column:1 / -1">
            <div class="mono dim" style="display:flex;justify-content:space-between"><span>Fortschritt RTX Spark 128 GB</span><b id="spark-pct-out">0 %</b></div>
            <div style="height:12px;background:#161616;border:1px solid var(--line);margin-top:8px;overflow:hidden">
              <div id="spark-bar" style="height:100%;width:0%;background:var(--spectrum);transition:width .2s"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <h3 class="sec-title" style="font-size:1.1rem">Stückzahl-Wahrheit pro Preispunkt (Direktlink-Gebühren bereits abgezogen)</h3>
    <table style="margin-bottom:22px">
      <thead>
        <tr>
          <th>Produkt-Stufe</th>
          <th>Brutto</th>
          <th>Gebühr</th>
          <th>Netto pro Kauf</th>
          <th>Stück für 5.999 €</th>
          <th>Stück für 8.490 €</th>
        </tr>
      </thead>
      <tbody>
        ${sparkTierRows}
      </tbody>
    </table>

    <div class="grid">
      <div class="card">
        <div class="card-top"><span class="mono badge ok">3-KLICK GUMROAD HEBEL</span></div>
        <h3>Sofort-Upsells &amp; Post-Cyber-Monday-Schwenk</h3>
        <ul style="padding-left:18px;display:grid;gap:8px;color:#d6d6d6;font-size:.92rem">
          ${sparkUpsellList}
        </ul>
      </div>
      <div class="card">
        <div class="card-top"><span class="mono badge warn">AUSZAHLUNGS- &amp; STEUER-SCHUTZ (AT)</span></div>
        <h3>Bevor die ersten größeren Summen fließen</h3>
        <p class="dim-p">1) Unter <code>gumroad.com/settings/payments</code> die hinterlegte Adresse exakt mit Meldezettel/Kontoauszug abgleichen, damit Stripe keine Auszahlung zurückhält.</p>
        <p class="dim-p">2) Vor größerem Verkaufsvolumen oder 1:1-Setup-Rechnungen eventuelle monatliche Zuverdienstgrenzen (PVA/AK) und UID/Vorsteuer-Abzug für den gewerblichen Hardware-Kauf kurz gegenprüfen.</p>
      </div>
    </div>
  </section>
</div>

<script>
// Tabs
document.querySelectorAll('.tbtn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const t = btn.dataset.tab;
    document.querySelectorAll('.tbtn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + t));
  });
});

// Reply-Intent opener for Post 2/2 (extracts numeric tweet ID from URL or raw ID so Thread never splits)
document.addEventListener('click', (e) => {
  const rbtn = e.target.closest('[data-open-reply]');
  if (!rbtn) return;
  const row = rbtn.parentElement;
  const inp = row ? row.querySelector('.reply-id-input') : null;
  if (!inp) return;
  const raw = inp.value.trim();
  const match = new RegExp('(?:status/|^)(\\\\d{5,25})').exec(raw);
  if (!match) {
    inp.focus();
    inp.placeholder = 'Bitte zuerst Post-1-URL oder numerische Tweet-ID einfügen (oder im X-Composer „+“ nutzen)!';
    return;
  }
  const url = inp.dataset.template.replace('__POST_1_ID__', match[1]);
  window.open(url, '_blank', 'noopener');
});

// Copy handler (supports both data-copy-target textarea ID and data-copy-text inline value)
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-copy-target],[data-copy-text]');
  if (!btn) return;
  const text = btn.dataset.copyText !== undefined
    ? btn.dataset.copyText
    : (document.getElementById(btn.dataset.copyTarget)?.value || '');
  try {
    await navigator.clipboard.writeText(text);
    const prev = btn.textContent;
    btn.textContent = 'Kopiert ✓';
    setTimeout(() => { btn.textContent = prev; }, 1400);
  } catch {
    const area = btn.dataset.copyTarget ? document.getElementById(btn.dataset.copyTarget) : null;
    if (area) { area.select(); document.execCommand('copy'); }
  }
});

// Buffer CSV download
const csvBtn = document.getElementById('download-buffer-csv');
if (csvBtn) {
  csvBtn.addEventListener('click', () => {
    const csvText = ${JSON.stringify(csvContent)};
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'nobis23-buffer-schedule.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

// Persistent checklist
const STORE_KEY = 'nobis23_growth_steps_v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch {}
function updateStepCount() {
  const boxes = [...document.querySelectorAll('input[data-step]')];
  const done = boxes.filter((b) => b.checked).length;
  const el = document.getElementById('step-counter');
  if (el) el.textContent = done + '/' + boxes.length;
}
document.querySelectorAll('input[data-step]').forEach((box) => {
  const k = box.dataset.step;
  box.checked = Boolean(saved[k]);
  box.addEventListener('change', () => {
    saved[k] = box.checked;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch {}
    updateStepCount();
  });
});
updateStepCount();

// Sale countdown
const saleEnd = new Date(${JSON.stringify(SALE_END_ISO)});
function tickSale() {
  const el = document.getElementById('sale-countdown');
  if (!el) return;
  const ms = saleEnd - new Date();
  if (ms <= 0) {
    el.textContent = 'Cyber Monday beendet (Standardpreise aktiv)';
    return;
  }
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  el.textContent = 'NOBIS23LAUNCH (-70 %) noch ' + h + 'h ' + m + 'm';
}
tickSale();
setInterval(tickSale, 30000);

// RTX Spark 128 GB funding calculator
const SPARK_STORE = 'nobis23_spark_fund_v1';
const sparkTargetEl = document.getElementById('spark-target-select');
const sparkSeedEl = document.getElementById('spark-seed-eur');
const sparkQtyEls = [...document.querySelectorAll('.spark-qty')];
function fmtDe(num) {
  return num.toFixed(2).replace('.', ',') + ' \u20ac';
}
function netUnit(price) {
  if (price <= 0) return 0;
  return Math.max(0, Math.round((price * (1 - 0.129) - 0.77) * 100) / 100);
}
function updateSparkCalc() {
  if (!sparkTargetEl || !sparkSeedEl) return;
  const target = Math.max(1, Number(sparkTargetEl.value) || 5999);
  const seed = Math.max(0, Number(sparkSeedEl.value) || 0);
  let gross = 0;
  let salesNet = 0;
  const qtyMap = {};
  sparkQtyEls.forEach((inp) => {
    const price = Number(inp.dataset.price) || 0;
    const qty = Math.max(0, Math.floor(Number(inp.value) || 0));
    qtyMap[String(price)] = qty;
    gross += qty * price;
    salesNet += qty * netUnit(price);
  });
  const fees = Math.max(0, gross - salesNet);
  const totalNet = seed + salesNet;
  const rem = Math.max(0, target - totalNet);
  const pct = Math.min(100, Math.round((totalNet / target) * 1000) / 10);
  document.getElementById('spark-gross-out').textContent = fmtDe(gross);
  document.getElementById('spark-fees-out').textContent = '-' + fmtDe(fees);
  document.getElementById('spark-net-out').textContent = fmtDe(totalNet);
  document.getElementById('spark-rem-out').textContent = rem === 0 ? '0,00 \u20ac (ZIEL ERREICHT)' : fmtDe(rem);
  document.getElementById('spark-pct-out').textContent = pct + ' %';
  document.getElementById('spark-bar').style.width = pct + '%';
  document.getElementById('spark-status-badge').textContent = rem === 0 ? 'FINANZIERT' : 'NOCH ' + fmtDe(rem);
  try {
    localStorage.setItem(SPARK_STORE, JSON.stringify({ target: sparkTargetEl.value, seed, qtyMap }));
  } catch {}
}
if (sparkTargetEl && sparkSeedEl) {
  try {
    const st = JSON.parse(localStorage.getItem(SPARK_STORE) || 'null');
    if (st) {
      if (st.target) sparkTargetEl.value = st.target;
      if (st.seed !== undefined) sparkSeedEl.value = String(st.seed);
      if (st.qtyMap) {
        sparkQtyEls.forEach((inp) => {
          const v = st.qtyMap[String(inp.dataset.price)];
          if (v !== undefined) inp.value = String(v);
        });
      }
    }
  } catch {}
  sparkTargetEl.addEventListener('change', updateSparkCalc);
  sparkSeedEl.addEventListener('input', updateSparkCalc);
  sparkQtyEls.forEach((inp) => inp.addEventListener('input', updateSparkCalc));
  updateSparkCalc();
}
</script>
</body>
</html>`;
}
