import fs from 'node:fs';
import path from 'node:path';
import { buildEvaluatedGrowthCampaign } from '../../x-connector/payloads/nobis23-growth-campaign.mjs';
import {
  DISCOUNT_CODE,
  GUMROAD_BOOKS,
  HUB_URLS,
  READY_TO_PUBLISH_GUMROAD_LISTINGS,
  SOUNDCLOUD_PROFILES,
  SPOTIFY_RELEASES,
  buildGumroadUrl,
  buildSparkFundingPlan,
  computeSalePrice,
  formatEurDe,
  getCatalogTotals
} from './catalog.mjs';

/**
 * Release-Kit-Builder 100% compatible generator & validator (zero invented facts, strict char limits).
 */
const META_FIELDS = [
  'title', 'artist', 'version', 'genre', 'subgenre', 'bpm', 'key', 'duration',
  'release_date', 'label', 'language', 'explicit', 'isrc', 'upc', 'credits', 'p_line', 'c_line'
];

export const RELEASE_BRIEFS = {
  'widerspruch23-yuga-i': {
    title: 'Yuga I',
    artist: 'Widerspruch23',
    version: 'Single',
    genre: 'Electronic',
    subgenre: 'Underground Tekno',
    bpm: 165,
    key: 'Bm',
    duration: '8:43',
    release_date: '2026-11-21',
    label: '14131951 Records DK',
    language: 'zxx',
    explicit: false,
    isrc: null,
    upc: '700074641115',
    credits: null,
    p_line: '2026 14131951 Records DK',
    c_line: '2026 14131951 Records DK',
    mood_de: 'Hypnotisch-melancholischer Underground-Tekno aus 100 % eigener Synthese ohne Fremd-Samples.',
    mood_en: 'Hypnotic melancholic underground tekno built from 100% custom synthesis with zero external samples.',
    details_de: 'Langer Breakdown-Atemraum nach der 3+1-Regel, klarer Tanz-Anker auf 2 und 4 und Oktav-Finale. Jetzt live auf Spotify und Apple Music.',
    details_en: 'Extended breakdown breathing space following the 3+1 rule, crisp 2-and-4 dance anchor, and octave finale. Live now on Spotify and Apple Music.',
    formats: ['Spotify Stream', 'Apple Music', '24-Bit / 44.1 kHz Master WAV'],
    tags: [
      'underground techno', 'mental tekno', 'acid tekno', 'hybrid tekno', 'hard techno',
      'hypnotic', 'melancholic', 'dark', 'driving', 'raw synthesis',
      '165 bpm', 'b minor', 'warehouse', 'late night', 'rave',
      'peak time', 'club', 'dj tool', 'austria', 'custom vst3'
    ]
  },
  'mentalshift23-frei-wie-das-morgenlicht': {
    title: 'Frei wie das Morgenlicht',
    artist: 'MentalShift23',
    version: 'EP',
    genre: 'Electronic',
    subgenre: 'Melodic Techno',
    bpm: null,
    key: null,
    duration: '24:52',
    release_date: '2026-11-21',
    label: null,
    language: 'de',
    explicit: false,
    isrc: null,
    upc: null,
    credits: null,
    p_line: '2026 MentalShift23',
    c_line: '2026 MentalShift23',
    mood_de: 'Fünf melodisch-treibende Elektronik-Titel mit deutschen Texten über Freiheit, Aufbruch und Weite.',
    mood_en: 'Five melodic driving electronic tracks with German vocals exploring freedom, horizon, and forward motion.',
    details_de: 'Enthält „Glas und Himmel /Freedom/IBK/2k26“, „Compression Breakthrough“, „The Final Frontier 23“, „Der finale Schritt“ und „Compression Breakthrough Second Push“.',
    details_en: 'Includes Glas und Himmel, Compression Breakthrough, The Final Frontier 23, Der finale Schritt, and Compression Breakthrough Second Push.',
    formats: ['Spotify 5-Track EP', 'SoundCloud Stream'],
    tags: [
      'melodic techno', 'trance', 'electronic', 'german electronic', 'progressive',
      'uplifting', 'hopeful', 'energetic', 'atmospheric', 'euphoric',
      'sunrise', 'morning', 'vocal techno', 'driving', 'wide',
      'festival', 'roadtrip', 'focus', 'tirol', 'austria'
    ]
  },
  'nobis23-fragile-giants': {
    title: 'Fragile Giants',
    artist: 'NOBIS23',
    version: 'Single',
    genre: 'Electronic',
    subgenre: 'Hybrid Tekno',
    bpm: 162,
    key: 'Bm',
    duration: '6:50',
    release_date: null,
    label: 'NOBIS23',
    language: 'zxx',
    explicit: false,
    isrc: null,
    upc: null,
    credits: null,
    p_line: null,
    c_line: null,
    mood_de: 'Epischer Hybrid-Tekno mit zartem Moll-Motiv gegen druckvolles 162-BPM-Fundament (−8,5 LUFS Master).',
    mood_en: 'Epic hybrid tekno contrasting a fragile minor motif against a driving 162 BPM low-end (-8.5 LUFS master).',
    details_de: '100 % eigene MIDI- und Synth-Komposition ohne Samples. Gemessen mit −8,5 LUFS, −2,7 dBTP und 5,1 LU Dynamikumfang in 24 Bit / 44,1 kHz.',
    details_en: '100% original MIDI and synth composition without samples. Measured at -8.5 LUFS, -2.7 dBTP, and 5.1 LU dynamic range in 24-bit / 44.1 kHz.',
    formats: ['24-Bit / 44.1 kHz WAV Master', 'Upcoming Spotify & SoundCloud Release'],
    tags: [
      'hybrid tekno', 'underground techno', 'melodic tekno', 'acid techno', 'electronic',
      'epic', 'fragile', 'melancholic', 'hypnotic', 'cinematic',
      '162 bpm', 'b minor', 'analog feel', 'dynamic', 'deep',
      'warehouse', 'closing track', 'rave', 'live synth', 'austria'
    ]
  }
};

export function generateAndValidateReleaseKit(brief, outDir) {
  const dir = path.resolve(outDir);
  fs.mkdirSync(path.join(dir, 'texte'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'social'), { recursive: true });

  const meta = {};
  const missing = [];
  for (const k of META_FIELDS) {
    const val = brief[k] !== undefined && brief[k] !== '' ? brief[k] : null;
    meta[k] = val;
    if (val === null) missing.push(k);
  }
  fs.writeFileSync(path.join(dir, 'metadata.json'), `${JSON.stringify(meta, null, 2)}\n`, 'utf8');

  const coreDe = `${meta.artist} – ${meta.title} (${meta.genre}${meta.bpm ? `, ${meta.bpm} BPM` : ''}${meta.key ? `, ${meta.key}` : ''}). ${brief.mood_de}`.trim();
  const coreEn = `${meta.artist} – ${meta.title} (${meta.genre}${meta.bpm ? `, ${meta.bpm} BPM` : ''}${meta.key ? `, ${meta.key}` : ''}). ${brief.mood_en}`.trim();

  const fmtDesc = (short, med, long) =>
    `## Kurz\n${short.slice(0, 200)}\n\n## Mittel\n${med.slice(0, 500)}\n\n## Lang\n${long.slice(0, 1200)}\n`;

  fs.writeFileSync(path.join(dir, 'texte/beschreibung_de.md'), fmtDesc(coreDe, `${coreDe} ${brief.details_de}`.trim(), `${coreDe} ${brief.details_de}`.trim()), 'utf8');
  fs.writeFileSync(path.join(dir, 'texte/beschreibung_en.md'), fmtDesc(coreEn, `${coreEn} ${brief.details_en}`.trim(), `${coreEn} ${brief.details_en}`.trim()), 'utf8');

  const formats = brief.formats.join(', ');
  fs.writeFileSync(path.join(dir, 'texte/shop_de.md'), `${coreDe}\nEnthaltene Formate: ${formats}.\n`, 'utf8');
  fs.writeFileSync(path.join(dir, 'texte/shop_en.md'), `${coreEn}\nIncluded formats: ${formats}.\n`, 'utf8');

  const tags = [...new Set(brief.tags.map((t) => String(t).replace(/^#+/, '').trim().toLowerCase()).filter(Boolean))].slice(0, 25);
  fs.writeFileSync(path.join(dir, 'tags.txt'), `${tags.join('\n')}\n`, 'utf8');

  for (const [phase, dePrefix, enPrefix] of [
    ['teaser', 'Demnächst:', 'Upcoming:'],
    ['release', 'Jetzt draußen:', 'Out now:'],
    ['nachfass', 'Eine Woche draußen:', 'One week out:']
  ]) {
    const sDe = `${dePrefix} ${coreDe}`.slice(0, 300);
    const sEn = `${enPrefix} ${coreEn}`.slice(0, 300);
    fs.writeFileSync(path.join(dir, `social/${phase}.md`), `## Kurz DE\n${sDe}\n\n## Kurz EN\n${sEn}\n`, 'utf8');
  }

  const checklist = [
    '# Release-Checkliste',
    '',
    '## Offen (im Brief nicht angegeben – nicht erfunden)',
    ...(missing.length ? missing.map((m) => `- [ ] \`${m}\` ergänzen`) : ['- Keine offenen Metadaten-Felder']),
    '',
    '## Technische Prüfung vor Vertrieb',
    '- [ ] Unkomprimiertes Master-Audio (WAV/AIFF) geprüft',
    '- [ ] Quadratisches Cover in hoher Auflösung (3000x3000 px, ohne Text-URLs) geprüft',
    '- [ ] Vorlaufzeit beim eigenen Vertrieb abgeglichen (mind. 7–14 Tage für Spotify Editorial Pitch)'
  ].join('\n') + '\n';
  fs.writeFileSync(path.join(dir, 'checkliste.md'), checklist, 'utf8');

  const errors = validateKitDirectory(dir);
  return { dir, errors, missing };
}

export function validateKitDirectory(kitDir) {
  const dir = path.resolve(kitDir);
  const errors = [];
  const reqFiles = [
    'metadata.json', 'texte/beschreibung_de.md', 'texte/beschreibung_en.md',
    'texte/shop_de.md', 'texte/shop_en.md', 'tags.txt',
    'social/teaser.md', 'social/release.md', 'social/nachfass.md', 'checkliste.md'
  ];
  for (const f of reqFiles) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) errors.push(`Datei fehlt: ${f}`);
    else if (!fs.readFileSync(p, 'utf8').trim()) errors.push(`Datei leer: ${f}`);
  }
  if (errors.length) return errors;

  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'metadata.json'), 'utf8'));
  const checklist = fs.readFileSync(path.join(dir, 'checkliste.md'), 'utf8');
  for (const k of META_FIELDS) {
    if (!(k in meta)) errors.push(`metadata.json: Feld '${k}' fehlt`);
    else if (meta[k] === null && !checklist.includes(`\`${k}\``)) {
      errors.push(`metadata.json: '${k}' ist null, fehlt aber in checkliste.md unter Offen`);
    }
  }

  const tags = fs.readFileSync(path.join(dir, 'tags.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
  if (tags.length < 15 || tags.length > 25) errors.push(`tags.txt: ${tags.length} Tags (erlaubt: 15–25)`);
  if (tags.some((t) => t.includes('#'))) errors.push('tags.txt: Raute # nicht erlaubt');

  for (const f of ['texte/beschreibung_de.md', 'texte/beschreibung_en.md']) {
    const txt = fs.readFileSync(path.join(dir, f), 'utf8');
    const sec = (h) => new RegExp(`## ${h}\\r?\\n([\\s\\S]*?)(?=\\r?\\n## |$)`).exec(txt)?.[1]?.trim() ?? '';
    if (sec('Kurz').length > 200) errors.push(`${f}: Kurz > 200 (${sec('Kurz').length})`);
    if (sec('Mittel').length > 500) errors.push(`${f}: Mittel > 500 (${sec('Mittel').length})`);
    if (sec('Lang').length > 1200) errors.push(`${f}: Lang > 1200 (${sec('Lang').length})`);
  }

  for (const f of ['social/teaser.md', 'social/release.md', 'social/nachfass.md']) {
    const txt = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const h of ['Kurz DE', 'Kurz EN']) {
      const s = new RegExp(`## ${h}\\r?\\n([\\s\\S]*?)(?=\\r?\\n## |$)`).exec(txt)?.[1]?.trim() ?? '';
      if (s.length > 300) errors.push(`${f} (${h}): ${s.length} > 300`);
    }
  }
  return errors;
}

/**
 * Spotify Editorial & Independent Curator Pitches (strictly <= 500 chars for Spotify for Artists).
 */
export const SPOTIFY_EDITORIAL_PITCHES = [
  {
    id: 'pitch-fragile-giants',
    target: 'Spotify for Artists Editorial Pitch (mind. 7 Tage vor Release einreichen)',
    track: 'NOBIS23 – Fragile Giants (162 BPM · h-Moll · 6:50)',
    text: '162 BPM hypnotic hybrid tekno from Tyrol, Austria — built 100% from original MIDI and custom synthesis with zero sample packs (-8.5 LUFS, 5.1 LU dynamic range). A fragile B-minor motif transforms across 6:50 from stripped breakdown intimacy into a driving 2-and-4 dance-anchor peak, bridging mental underground tekno with emotional melodic tension. Ideal for Peak Time Techno, Hard Techno, and late-night rave focus playlists.'
  },
  {
    id: 'pitch-kali-yuga',
    target: 'Spotify for Artists Editorial Pitch (für Dezember-Single / Yuga-EP)',
    track: 'Widerspruch23 – Kali Yuga (180 BPM · 5:04 · 100 % Custom VST3)',
    text: '180 BPM raw mental & acid tekno crafted on my own C++ VST3 synthesizers (SHIFT23 & SHIFT23 FX) in Schwaz, Austria — zero samples, pure synthesis. Structured around the 3+1 dramaturgy rule: stripped tension breaks, an 80 Hz high-passed sidechain foundation, and an unexpected final-quarter eruption. Follows Yuga I and 20,400+ organic SoundCloud plays under NOBIS23. Built for fast underground warehouse, acid, and rave playlists.'
  },
  {
    id: 'pitch-indie-curators-live',
    target: 'Unabhängige Spotify-Playlist-Kuratoren (Sofort nutzbar für bereits LIVE Releases)',
    track: 'Widerspruch23 – Yuga I & MentalShift23 – Frei wie das Morgenlicht',
    text: 'Servus! Ich produziere in Tirol elektronische Musik auf eigenen C++-VST3-Synths (0 Fremd-Samples, 20.400+ organische Plays auf SoundCloud). Gerade sind zwei Releases live auf Spotify: 1) Widerspruch23 – „Yuga I“ (165 BPM h-Moll Underground/Mental Tekno, 8:43): https://open.spotify.com/track/6DrzepcBSQ2526EkHhufu6 | 2) MentalShift23 – „Glas und Himmel“ (Melodic Techno): https://open.spotify.com/track/5eDNLYKwkUO2Ji0ZcUCfd2 – passt einer davon in deine Playlist?'
  }
];

/**
 * Value-First Community Posts (90 % echter Praxis-Nutzen, 0 % billiger Werbe-Spam).
 */
export const COMMUNITY_VALUE_POSTS = [
  {
    id: 'reddit-technoproduction-en',
    channel: 'Reddit: r/TechnoProduction oder r/ableton (EN · Value-First Breakdown)',
    title: '3 small mix & arrangement rules from building 162–180 BPM Tekno with zero sample packs (10-min fader reset + 80 Hz SC filter)',
    body: [
      'After finishing ~20 long-form underground/mental tekno tracks (162–180 BPM, B minor / D minor) using only synthesis, these three simple rules fixed 90% of the "sounds huge in the studio, turns to mud in the car" problem for me:',
      '',
      '1. **The 10-Minute Fader-Only Rough Mix (Mono, eyes closed):** Pull *every* fader to -inf, loop the loudest drop, bring the Kick to **-10 dB peak** on the master, bring Bass up until Kick+Bass feel like one instrument, then add Theme -> Hats -> Pads. Master peak stays between **-6 and -3 dB** before any limiter.',
      '2. **80 Hz High-Pass inside the Sidechain Detector:** In Ableton Compressor (External Sidechain from Post-FX Kick, 4:1, Auto Release On), setting the internal **SC Filter HPF to 80 Hz (Q ~0.71)** gives ~7 dB clean pocket ducking without sub-tail flutter.',
      '3. **Hard 5-Voice Ceiling + Breathing Gaps:** Never let more than 5 elements play at once. Instead of stacking loops, end the acid/lead 8–16 bars early so the next element enters into naked space.',
      '',
      'I distilled all my one-page studio recipes (Mix, Sound Design, Ableton Live 12, Mastering, Arrangement) + a free full sample recipe and custom VST3 audio demos on my workshop page if anyone wants the cheat sheets: https://nobis23-werkstatt.netlify.app/#buecher (70% Cyber Monday code `NOBIS23LAUNCH` is auto-applied through Nov 30, and my latest 0-sample single *Widerspruch23 – Yuga I* is up in the streaming section too).',
      '',
      'Curious how you handle low-end separation above 160 BPM — offbeat single-note bass or rumble tail?'
    ].join('\n')
  },
  {
    id: 'reddit-linux-de',
    channel: 'Reddit: r/de_EDV / Linux-Audio / Mastodon (@nob_is23 · #LinuxAudio #Musikproduktion #IndieDev)',
    title: 'Werkstatt-Bericht: Eigene C++-VST3-Synthesizer, PipeWire-Latenz & 1-Seiten-Rezepte ohne Abo-Ballast',
    body: [
      'Kurzer Blick in meine Audio- & Indie-Werkstatt aus Tirol:',
      '',
      'Mich haben aufgeblähte 300-Seiten-Handbücher und Sample-Baukästen genervt – deshalb habe ich zwei eigene VST3-Plugins in C++ gebaut (`SHIFT23` für Kick/Bass/Acid/Wavetable + `SHIFT23 FX` für taktgenaue Riser/Impacts) und meine Studio- & Terminal-Notizen in kompakte **1-Kapitel-pro-Seite-Rezeptbücher** gegossen (u. a. PipeWire-Setup & Windows-Plugins unter Linux, 8 Python/ffmpeg-Messskripte für LUFS/True-Peak, Ableton-Racks und ein 10-Minuten-Rohmix-Rezept).',
      '',
      '- Kostenlose Leseprobe, WebAudio-Anomalien-Hörlabor (41,2-Hz-Missing-Fundamental) & alle 15 Kitchen-PDFs (bis Cyber Monday 30.11. mit automatisch abgezogenen −70 % ab 2,70 €): https://nobis23-werkstatt.netlify.app/#buecher',
      '- Wie ein 8:43-Track komplett ohne Fremd-Samples klingt (*Widerspruch23 – Yuga I* auf Spotify & *NOBIS23* auf SoundCloud): https://nobis23-werkstatt.netlify.app/#streaming',
      '',
      'Nutzt hier noch jemand `ffmpeg ebur128` in eigenen Skripten zum automatischen Gegenmessen vor dem Mastering?'
    ].join('\n')
  },
  {
    id: 'reels-shorts-15s-hook',
    channel: 'Instagram Reels (@nob_is23 / @da.tropfn.im.meer) · TikTok · YouTube Shorts (über Buffer Free)',
    title: '15-Sekunden Video-Hook (nutze portal-gun.mp4 ODER Yuga_EP_4_Kali_Yuga_Teaser.wav ab Takt 305)',
    body: [
      '🎬 TEXT IM BILD (Sekunde 0–3): „0 Samples. 165 BPM. Eigener C++-Synth.“',
      '🎬 TEXT IM BILD (Sekunde 4–10): „Kick auf -10 dB, höchstens 5 Spuren gleichzeitig, im Finale +1 Oktave.“',
      '🎬 TEXT IM BILD (Sekunde 11–15): „Voller Track auf Spotify (Widerspruch23 – Yuga I) + alle 15 Studio-Bücher -70 % (Link in Bio)“',
      '',
      '📋 CAPTION ZUM KOPIEREN:',
      'Dein Track klingt im Studio groß und im Auto nach Brei? 80 % entscheidet der 10-Minuten-Rohmix nur mit Fadern (kostenlose Leseprobe direkt auf meiner Werkstatt-Seite).',
      '',
      '🎧 Neu auf Spotify: Widerspruch23 – „Yuga I“ & MentalShift23 – „Frei wie das Morgenlicht“',
      '📚 Bis Montag 23:59 Uhr: −70 % auf alle 15 Kitchen-Bücher (ab 2,70 €, Code NOBIS23LAUNCH automatisch im Link aktiv):',
      '👉 https://nobis23-werkstatt.netlify.app/'
    ].join('\n')
  }
];

/**
 * Ready-to-import Buffer CSV schedule (Official Buffer Bulk Upload Header: Text,Image URL,Tags,Posting Time).
 */
export const BUFFER_SCHEDULE_ROWS = [
  {
    postingTime: '2026-11-29 17:30',
    tags: '',
    text: 'Dein Track klingt im Studio fett und im Auto nach Brei? Probier den 10-Minuten-Rohmix (kostenlose Leseprobe auf der Seite) – und hol dir bis Montag 23:59 alle 15 Kitchen-Bücher mit 70 % Rabatt (ab 2,70 €, Code automatisch aktiv): https://nobis23-werkstatt.netlify.app/#buecher',
    imageUrl: 'https://nobis23-werkstatt.netlify.app/og-image.png'
  },
  {
    postingTime: '2026-11-29 20:15',
    tags: '',
    text: '0 Fremd-Samples, 165 BPM h-Moll, 8:43 Minuten Reise: „Yuga I“ von Widerspruch23 ist live auf Spotify & Apple Music – zusammen mit der 5-Track-EP „Frei wie das Morgenlicht“ von MentalShift23: https://nobis23-werkstatt.netlify.app/#streaming',
    imageUrl: 'https://nobis23-werkstatt.netlify.app/og-image.png'
  },
  {
    postingTime: '2026-11-30 12:15',
    tags: '',
    text: 'Cyber Monday Endspurt (endet heute 23:59): Producer Kitchen für 2,70 € statt 9 €, Mix Kitchen für 5,70 € statt 19 €, Mother of God Kitchen (DE+EN, 65 S.) für 6,90 € statt 23 €. Code NOBIS23LAUNCH ist im Link schon drin: https://nobis23.gumroad.com/l/producer-kitchen/NOBIS23LAUNCH',
    imageUrl: 'https://nobis23-werkstatt.netlify.app/og-image.png'
  },
  {
    postingTime: '2026-11-30 19:30',
    tags: '',
    text: 'Letzte 4 Stunden für −70 % auf alle 15 Studio-, Ableton-, Suno-, Linux- & Prompt-Rezeptbücher (kein Abo, sofort als PDF): https://nobis23-werkstatt.netlify.app/#buecher',
    imageUrl: 'https://nobis23-werkstatt.netlify.app/og-image.png'
  },
  {
    postingTime: '2026-12-02 18:00',
    tags: '',
    text: 'Über 20.400 Plays auf „Für Uns [162]“ auf SoundCloud – danke fürs Hören! Wer den dunklen 165-BPM-Bruder ohne ein einziges Sample auf Spotify speichern will → Widerspruch23 – „Yuga I“: https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv',
    imageUrl: 'https://nobis23-werkstatt.netlify.app/og-image.png'
  },
  {
    postingTime: '2026-12-05 17:00',
    tags: '',
    text: 'Wochenend-Session im Browser oder Kopfhörer: 5 Tracks Melodic Techno auf Deutsch („Frei wie das Morgenlicht“ von MentalShift23) jetzt auf Spotify streamen: https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo',
    imageUrl: 'https://nobis23-werkstatt.netlify.app/og-image.png'
  }
];

function csvEscape(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildBufferCsv() {
  const header = ['Text', 'Image URL', 'Tags', 'Posting Time'].join(',');
  const rows = BUFFER_SCHEDULE_ROWS.map((r) =>
    [csvEscape(r.text), csvEscape(r.imageUrl), csvEscape(r.tags ?? ''), csvEscape(r.postingTime)].join(',')
  );
  return `${[header, ...rows].join('\n')}\n`;
}

export const MENTALSHIFT_SITE_LINK_PATCH = [
  '<!-- Ersatz für den veralteten feichtinger7.gumroad.com-Link + fehlende Spotify/NOBIS23-Brücke auf mentalshift23.netlify.app -->',
  '<div class="links-bridge" style="display:flex;flex-wrap:wrap;gap:12px;margin-top:16px">',
  '  <a href="https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo" target="_blank" rel="noopener">🎧 Neue EP „Frei wie das Morgenlicht“ auf Spotify →</a>',
  '  <a href="https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv" target="_blank" rel="noopener">⚡ Widerspruch23 – „Yuga I“ (Spotify) →</a>',
  '  <a href="https://soundcloud.com/nobis23" target="_blank" rel="noopener">🔊 NOBIS23 auf SoundCloud (20.400+ Plays) →</a>',
  '  <a href="https://nobis23-werkstatt.netlify.app/#buecher" target="_blank" rel="noopener">📚 Die 15 Kitchen-Bücher &amp; VST3-Werkstatt →</a>',
  '</div>'
].join('\n');

export function buildFullLaunchpadSnapshot() {
  const totals = getCatalogTotals();
  const xCampaign = buildEvaluatedGrowthCampaign();
  return {
    generatedAt: '2026-11-29',
    discountCode: DISCOUNT_CODE,
    totals,
    hubUrls: HUB_URLS,
    books: GUMROAD_BOOKS.map((b) => ({
      ...b,
      salePriceEur: computeSalePrice(b.priceEur),
      regularLabel: formatEurDe(b.priceEur),
      saleLabel: formatEurDe(computeSalePrice(b.priceEur)),
      autoDiscountUrl: buildGumroadUrl(b.slug, { withOffer: true }),
      cleanUrl: buildGumroadUrl(b.slug, { withOffer: false })
    })),
    readyListings: READY_TO_PUBLISH_GUMROAD_LISTINGS,
    spotifyReleases: SPOTIFY_RELEASES,
    soundcloudProfiles: SOUNDCLOUD_PROFILES,
    spotifyEditorialPitches: SPOTIFY_EDITORIAL_PITCHES,
    communityPosts: COMMUNITY_VALUE_POSTS,
    bufferSchedule: BUFFER_SCHEDULE_ROWS,
    mentalshiftPatch: MENTALSHIFT_SITE_LINK_PATCH,
    sparkPlan: buildSparkFundingPlan(),
    xCampaign
  };
}
