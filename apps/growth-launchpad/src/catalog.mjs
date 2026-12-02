/**
 * Verified Ground-Truth Catalog for NOBIS23 · Widerspruch23 · MentalShift23.
 * Every URL, price, UPC, track duration, and play count was verified against live storefronts & local masters (2026-11-29).
 * Zero invented ISRCs/UPCs/quotes.
 */

export const DISCOUNT_CODE = 'NOBIS23LAUNCH';
export const DISCOUNT_PCT = 70;
export const SALE_END_ISO = '2026-11-30T23:59:59+01:00';

export const SPARK_128GB_TARGETS = {
  partner128: {
    id: 'partner128',
    label: 'RTX / DGX Spark Desktop 128 GB (Partner-Modell: Lenovo PGX / Asus GX10)',
    grossEur: 5999,
    netB2bAtEur: 4999.17
  },
  founders128: {
    id: 'founders128',
    label: 'NVIDIA DGX / RTX Spark Desktop 128 GB Founders Edition (4 TB NVMe)',
    grossEur: 8490,
    netB2bAtEur: 7075.0
  }
};

export function computeGumroadNetEur(grossEur, { viaDiscover = false } = {}) {
  if (grossEur <= 0) return 0;
  if (viaDiscover === true) {
    return Math.max(0, Math.round(grossEur * 0.7 * 100) / 100);
  }
  return Math.max(0, Math.round((grossEur * (1 - 0.129) - 0.77) * 100) / 100);
}

export const HUB_URLS = {
  werkstatt: 'https://nobis23-werkstatt.netlify.app/',
  werkstattBooks: 'https://nobis23-werkstatt.netlify.app/#buecher',
  werkstattPlugins: 'https://nobis23-werkstatt.netlify.app/#plugins',
  werkstattStreaming: 'https://nobis23-werkstatt.netlify.app/#streaming',
  werkstattForge: 'https://nobis23-werkstatt.netlify.app/#forge',
  wonderEngine: 'https://wonder-engine.paul-live.workers.dev/',
  gumroadRoot: 'https://nobis23.gumroad.com',
  gumroadPayoutSettings: 'https://gumroad.com/settings/payments',
  gumroadProfileEditor: 'https://app.gumroad.com/settings/profile',
  mentalshiftSite: 'https://mentalshift23.netlify.app/'
};

export const GUMROAD_BOOKS = [
  { slug: 'producer-kitchen', title: 'The Producer Kitchen', subtitle: 'KI- & Workflow-Rezepte für Musikproduzenten', pages: 23, recipes: 18, priceEur: 9.0, category: 'pick', starterPick: '★ Einstieg · Impulskauf' },
  { slug: 'mix-kitchen', title: 'The Mix Kitchen', subtitle: 'EQ-, Kompressor- & Raum-Rezepte für klare, druckvolle Mixe', pages: 15, recipes: 12, priceEur: 19.0, category: 'mix', starterPick: '★ Mix-Retter' },
  { slug: 'mother-of-god-kitchen', title: 'The Mother of God Kitchen', subtitle: 'Hotkeys, Terminal & KI-Agenten (DE + EN)', pages: 65, recipes: 63, priceEur: 23.0, category: 'ai', starterPick: '★ Flaggschiff DE + EN' },
  { slug: 'ableton-kitchen', title: 'The Ableton Kitchen', subtitle: 'Racks, Makros, Resampling & Arbeitsweise für Live 12', pages: 21, recipes: 12, priceEur: 17.0, category: 'daw', starterPick: '★ Live-12-Praxis' },
  { slug: 'god-mode-kitchen', title: 'The God-Mode Kitchen', subtitle: 'Hotkeys, Terminal & Multi-KI für Windows + Linux', pages: 42, recipes: 40, priceEur: 16.99, category: 'ai', starterPick: null },
  { slug: 'suno-kitchen', title: 'The Suno Kitchen', subtitle: 'Prompt-, Struktur- & Workflow-Rezepte für KI-Musik', pages: 17, recipes: 14, priceEur: 15.0, category: 'ai', starterPick: null },
  { slug: 'sound-design-kitchen', title: 'The Sound Design Kitchen', subtitle: 'Synth-Rezepte für Kick, Bass, Pad, Stab & Effekte', pages: 17, recipes: 14, priceEur: 19.0, category: 'mix', starterPick: null },
  { slug: 'arrangement-kitchen', title: 'The Arrangement Kitchen', subtitle: 'Vom 8-Takt-Loop zum fertigen Track', pages: 16, recipes: 13, priceEur: 17.0, category: 'mix', starterPick: null },
  { slug: 'mastering-kitchen', title: 'The Mastering Kitchen', subtitle: 'Lautheit, LUFS & release-fertige Master im Heimstudio', pages: 14, recipes: 11, priceEur: 19.0, category: 'mix', starterPick: null },
  { slug: 'finish-kitchen', title: 'The Finish Kitchen', subtitle: 'Routinen gegen den Ordner voller Skizzen', pages: 17, recipes: 11, priceEur: 10.0, category: 'mix', starterPick: null },
  { slug: 'release-kitchen', title: 'The Release Kitchen', subtitle: 'Vom fertigen Master zum Release auf allen Plattformen', pages: 15, recipes: 11, priceEur: 15.0, category: 'daw', starterPick: null },
  { slug: 'script-kitchen', title: 'The Script Kitchen', subtitle: '8 fertige Python-Skripte fürs Studio', pages: 21, recipes: 11, priceEur: 19.0, category: 'ai', starterPick: null },
  { slug: 'prompt-kitchen', title: 'The Prompt Kitchen', subtitle: '60 Prompt-Rezepte für Arbeit, Lernen & kreative Projekte', pages: 22, recipes: 12, priceEur: 12.0, category: 'ai', starterPick: null },
  { slug: 'linux-studio-kitchen', title: 'The Linux Studio Kitchen', subtitle: 'Musik produzieren unter Linux – von PipeWire bis Windows-Plugins', pages: 23, recipes: 11, priceEur: 15.0, category: 'daw', starterPick: null },
  { slug: 'reaper-kitchen', title: 'The REAPER Kitchen', subtitle: 'Einrichten, Aktionen, Vorlagen & Skripte', pages: 19, recipes: 12, priceEur: 17.0, category: 'daw', starterPick: null }
];

export function computeSalePrice(priceEur, pct = DISCOUNT_PCT) {
  return Math.round(priceEur * (100 - pct)) / 100;
}

export function formatEurDe(val) {
  return `${val.toFixed(2).replace('.', ',')} €`;
}

export function buildGumroadUrl(slug, { withOffer = true } = {}) {
  return `https://nobis23.gumroad.com/l/${slug}${withOffer ? `/${DISCOUNT_CODE}` : ''}`;
}

export function getCatalogTotals() {
  const totalRegularEur = Math.round(GUMROAD_BOOKS.reduce((sum, b) => sum + b.priceEur, 0) * 100) / 100;
  const totalSaleEur = Math.round(GUMROAD_BOOKS.reduce((sum, b) => sum + computeSalePrice(b.priceEur), 0) * 100) / 100;
  const totalPages = GUMROAD_BOOKS.reduce((sum, b) => sum + b.pages, 0);
  const totalRecipes = GUMROAD_BOOKS.reduce((sum, b) => sum + b.recipes, 0);
  // Mother of God Kitchen (63 recipes) incorporates the 40 base recipes of God-Mode Kitchen + 23 new agent recipes
  const godModeOverlap = GUMROAD_BOOKS.find((b) => b.slug === 'god-mode-kitchen')?.recipes ?? 0;
  const uniqueRecipes = totalRecipes - godModeOverlap;
  return {
    bookCount: GUMROAD_BOOKS.length,
    totalPages,
    totalRecipes,
    uniqueRecipes,
    totalRegularEur,
    totalSaleEur
  };
}

const CATALOG_SUMS = getCatalogTotals();

export const READY_TO_PUBLISH_GUMROAD_LISTINGS = [
  {
    slug: 'kitchen-komplett-paket',
    title: 'Das komplette Kitchen-Paket – Alle 15 Studio-, DAW- & KI-Rezeptbücher',
    regularPriceEur: 79.0,
    salePriceEur: 23.7,
    postSaleAnchorEur: 42.0,
    sourceAssetNote: 'Alle 15 bereits fertigen PDF-Dateien aus deinem bestehenden Gumroad-Katalog in 1 Produkt bündeln (spart Käufern 15 Einzel-Checkouts und hebt den Warenkorb von ~5 € auf 23,70 € bzw. 42 €).',
    tags: ['musikproduktion', 'ableton', 'mixing', 'mastering', 'sound design', 'suno', 'prompts', 'python', 'linux', 'bundle'],
    receiptText: 'Danke für dein Vertrauen in die komplette Werkstatt! Starte mit The Producer Kitchen oder dem 10-Minuten-Rohmix in The Mix Kitchen. 🎛️ – NOBIS23',
    htmlDescription: [
      `<p><strong>Alle ${CATALOG_SUMS.bookCount} Kitchen-Bücher in einem einzigen Download</strong> – statt ${formatEurDe(CATALOG_SUMS.totalRegularEur)} im Einzelkauf.</p>`,
      `<p>${CATALOG_SUMS.totalPages} kompakte Praxis-Seiten ohne Fülltext: Jedes Kapitel ist genau eine Seite, jedes der ${CATALOG_SUMS.uniqueRecipes} eigenständigen Rezepte (${CATALOG_SUMS.totalRecipes} Buch-Gänge gesamt; <em>Mother of God</em> enthält die 40 Rezepte aus <em>God-Mode</em> plus 23 Agenten-Rezepte &amp; englische Ausgabe) ist in 10 bis 30 Minuten umgesetzt.</p>`,
      '<h3>Enthaltene 15 Bücher (PDF, sofort verfügbar)</h3>',
      '<ul>',
      '<li><strong>Musik &amp; Klang (6 Bücher):</strong> Sound Design, Arrangement, Mix, Mastering, Finish &amp; Release Kitchen</li>',
      '<li><strong>DAW &amp; System (3 Bücher):</strong> Ableton Live 12, Linux Studio (PipeWire/Yabridge) &amp; REAPER Kitchen</li>',
      '<li><strong>KI, Prompts &amp; Automatisierung (6 Bücher):</strong> Mother of God (DE+EN, 65 S.), God-Mode, Producer, Suno, Script (Python/ffmpeg) &amp; Prompt Kitchen</li>',
      '</ul>',
      `<p>📄 ${CATALOG_SUMS.bookCount} PDFs · ${CATALOG_SUMS.uniqueRecipes} eigenständige Rezepte (${CATALOG_SUMS.totalPages} Seiten) · kein Abo · lebenslanger Zugriff.</p>`
    ].join('\n')
  },
  {
    slug: 'antigravity-fuer-einsteiger',
    title: 'Antigravity für Einsteiger – Vom ersten Prompt zum arbeitenden KI-Agenten',
    regularPriceEur: 12.0,
    salePriceEur: 3.6,
    sourceAssetNote: 'Fertiges PDF liegt bereits auf Google Drive bereit: Gumroad_Antigravity_fuer_Einsteiger.pdf (331,7 KB).',
    tags: ['antigravity', 'ki agenten', 'ai agents', 'coding', 'automatisierung', 'workflow', 'einsteiger', 'prompts', 'deutsch', 'ebook'],
    receiptText: 'Willkommen an Bord! Starte direkt mit Kapitel 1 und deinem ersten sauberen Projekt-Workspace. 🚀 – NOBIS23',
    htmlDescription: [
      '<p>Du willst mit <strong>Google Antigravity (AGY)</strong> echte Projekte bauen, ohne dich in Fachbegriffen oder kaputten Einstellungen zu verlieren?</p>',
      '<p><strong>Antigravity für Einsteiger</strong> führt dich klar und auf Deutsch durch Einrichtung, Regeln, Skills und sichere Agenten-Abläufe – Schritt für Schritt ohne Ballast.</p>',
      '<ul>',
      '<li><strong>Sauberer Start:</strong> Workspace, Regeln und Berechtigungen richtig setzen</li>',
      '<li><strong>Aufträge formulieren, die sitzen:</strong> wie der Agent prüft statt rät</li>',
      '<li><strong>Typische Anfängerfallen vermeiden:</strong> Kosten-, Kontext- und Dateischutz</li>',
      '</ul>',
      '<p>📄 Fertiges PDF auf Deutsch · sofort zum Download · kein Abo.</p>'
    ].join('\n')
  },
  {
    slug: 'antigravity-fuer-yodas',
    title: 'Antigravity für Yodas – Multi-Agenten, MCP-Server, Cache-Hygiene & Verifikation',
    regularPriceEur: 19.0,
    salePriceEur: 5.7,
    sourceAssetNote: 'Fertiges PDF liegt bereits auf Google Drive bereit: Gumroad_Antigravity_fuer_Yodas.pdf (352,1 KB).',
    tags: ['antigravity', 'mcp', 'multi agent', 'claude', 'prompt caching', 'software architecture', 'automation', 'developer', 'ai engineering', 'ebook'],
    receiptText: 'Möge die Verifikation mit dir sein! Starte mit der Prompt-Cache-Hygiene und dem Syzygos-Prüfgate. ⚡ – NOBIS23',
    htmlDescription: [
      '<p>Für alle, die KI-Agenten nicht nur chatten lassen, sondern als <strong>verlässliches Engineering-System</strong> betreiben.</p>',
      '<p><strong>Antigravity für Yodas</strong> bündelt fortgeschrittene Architektur-Rezepte aus echten Multi-Agenten-Läufen:</p>',
      '<ul>',
      '<li><strong>Eigene Skills &amp; MCP-Server:</strong> schlank schneiden ohne Kontext-Überflutung</li>',
      '<li><strong>Prompt-Cache-Hygiene:</strong> statischer Vorspann, deterministische Tool-Sortierung, Kosten drastisch senken</li>',
      '<li><strong>Gegenpol-Prüfung (Syzygos):</strong> unabhängige Verifikation statt KI-Echokammer</li>',
      '<li><strong>Parallele Subagenten &amp; Workspaces</strong> ohne Schreib-Kollisionen</li>',
      '</ul>',
      '<p>📄 Fertiges PDF auf Deutsch · sofort zum Download · kein Abo.</p>'
    ].join('\n')
  },
  {
    slug: 'antigravity-komplett-bundle',
    title: 'Das Antigravity Duo – Einsteiger + Yodas Komplettpaket (2 PDFs)',
    regularPriceEur: 31.0,
    salePriceEur: 9.3,
    postSaleAnchorEur: 24.0,
    sourceAssetNote: 'Bündelt die beiden fertigen Google-Drive-PDFs (Antigravity für Einsteiger + Antigravity für Yodas) zu einem sauberen 24-€-Dauerpaket.',
    tags: ['antigravity', 'ki agenten', 'mcp', 'multi agent', 'prompt caching', 'ai engineering', 'workflow', 'automation', 'deutsch', 'bundle'],
    receiptText: 'Starkes Upgrade! Starte mit dem Einsteiger-Leitfaden für das Fundament und geh danach in Yodas für MCP, Cache-Hygiene & Syzygos-Verifikation. ⚡ – NOBIS23',
    htmlDescription: [
      '<p><strong>Beide deutschen Antigravity-Handbücher in einem Paket</strong> – vom sauberen ersten Agenten-Workspace bis zur geprüften Multi-Agenten-Architektur.</p>',
      '<ul>',
      '<li><strong>Teil 1 – Antigravity für Einsteiger:</strong> Workspace, Regeln, sichere Berechtigungen &amp; präzise Aufträge statt Rätselraten</li>',
      '<li><strong>Teil 2 – Antigravity für Yodas:</strong> Eigene Skills &amp; MCP-Server, Prompt-Cache-Hygiene, parallele Subagenten &amp; Syzygos-Gegenprobe</li>',
      '</ul>',
      '<p>📄 2 fertige PDFs auf Deutsch · sofort zum Download · kein Abo.</p>'
    ].join('\n')
  },
  {
    slug: 'nobis23-producer-ai-vault',
    title: 'NOBIS23 Complete Studio, MIDI & AI Vault (Alle 17 Bücher + 8 geprüfte Tekno-MIDIs + 24-Bit Reference Masters)',
    regularPriceEur: 149.0,
    salePriceEur: 44.7,
    postSaleAnchorEur: 119.0,
    sourceAssetNote: 'Bündelt alle 15 Kitchen-PDFs + 2 Antigravity-PDFs + 8 binär geprüfte Tekno-/Bridge-MIDI-Clips (162–180 BPM) + 24-Bit WAV Reference Masters (Yuga I & Fragile Giants) sowie optional dein C++-VST3-Duo (SHIFT23 / SHIFT23 FX).',
    tags: ['ableton', 'tekno', 'midi', 'sound design', 'mixing', 'mastering', 'ai agents', 'antigravity', 'vst3', 'bundle'],
    receiptText: 'Willkommen im kompletten NOBIS23 Vault! Alle 17 Studio- & KI-Bücher, die 8 geprüften Tekno-MIDIs und die 24-Bit Reference Masters warten im Download. Viel Druck im Studio! 🎛️ – NOBIS23',
    htmlDescription: [
      '<p><strong>Das komplette NOBIS23 Produktions- &amp; KI-Archiv in einem Download</strong> – statt einzelner PDFs und verstreuter Einzelkäufe.</p>',
      '<ul>',
      `<li><strong>Alle ${CATALOG_SUMS.bookCount} Kitchen-Bücher (${CATALOG_SUMS.totalPages} Seiten / ${CATALOG_SUMS.uniqueRecipes} eigenständige Rezepte):</strong> Sound Design, Arrangement, Mix, Mastering, Finish, Release, Ableton, Linux Studio, REAPER, Suno, Script, Prompt, Producer, God-Mode &amp; Mother of God</li>`,
      '<li><strong>Beide Antigravity-KI-Bücher (DE):</strong> Einsteiger + Yodas Komplettpaket für echte Agenten-Workflows</li>',
      '<li><strong>8 binär geprüfte Tekno- &amp; Bridge-MIDI-Clips:</strong> Tribe-Basslines, Hook-Drops, Psy-Break-Arps, 909-Drums &amp; Übergangs-Bridges (162–180 BPM)</li>',
      '<li><strong>24-Bit Reference Masters &amp; Synth-DNA:</strong> Ungeschönte WAV-Referenzen (Yuga I &amp; Fragile Giants) plus optionaler Zugang zu den eigenen C++-VST3-Synths SHIFT23 &amp; SHIFT23 FX</li>',
      '</ul>',
      '<p>⚡ Einmaliger Kauf · lebenslanger Zugriff · kein Abo · jeder Kauf unterstützt direkt den Ausbau der lokalen KI- &amp; Audio-Workstation.</p>'
    ].join('\n')
  }
];

export function buildSparkFundingPlan() {
  const tiers = [
    { id: 'sale-single', label: 'Sale-Einzelbuch (2,70 €)', grossEur: 2.7 },
    { id: 'regular-single', label: 'Regulär-Einzelbuch Ø (17,00 €)', grossEur: 17.0 },
    { id: 'antigravity-duo', label: 'Antigravity Duo Dauerpreis (24,00 €)', grossEur: 24.0 },
    { id: 'kitchen-bundle', label: 'Kitchen-Komplett-Paket Dauerpreis (42,00 €)', grossEur: 42.0 },
    { id: 'producer-vault', label: 'Complete Studio, MIDI & AI Vault (119,00 €)', grossEur: 119.0 }
  ].map((t) => {
    const netDirectEur = computeGumroadNetEur(t.grossEur);
    const netDiscoverEur = computeGumroadNetEur(t.grossEur, { viaDiscover: true });
    return {
      ...t,
      netDirectEur,
      netDiscoverEur,
      feeDirectEur: Math.round((t.grossEur - netDirectEur) * 100) / 100,
      unitsForPartner128: Math.ceil(SPARK_128GB_TARGETS.partner128.grossEur / netDirectEur),
      unitsForFounders128: Math.ceil(SPARK_128GB_TARGETS.founders128.grossEur / netDirectEur)
    };
  });

  const calcMixNet = (counts) => {
    const lineItems = [
      { id: 'vault', label: 'Studio, MIDI & AI Vault (119 €)', units: counts.vault, grossEach: 119.0, netEach: computeGumroadNetEur(119.0) },
      { id: 'kitchen', label: 'Kitchen-Komplett-Paket (42 €)', units: counts.kitchen, grossEach: 42.0, netEach: computeGumroadNetEur(42.0) },
      { id: 'duo', label: 'Antigravity Duo (24 €)', units: counts.duo, grossEach: 24.0, netEach: computeGumroadNetEur(24.0) },
      { id: 'single', label: 'Einzelbücher Ø (17 €)', units: counts.single, grossEach: 17.0, netEach: computeGumroadNetEur(17.0) },
      { id: 'service', label: '1:1 AI-/Studio-Setup Paket (990 €)', units: counts.service, grossEach: 990.0, netEach: computeGumroadNetEur(990.0) }
    ];
    const totalNetEur = Math.round(lineItems.reduce((s, x) => s + x.units * x.netEach, 0) * 100) / 100;
    const totalGrossEur = Math.round(lineItems.reduce((s, x) => s + x.units * x.grossEach, 0) * 100) / 100;
    return { lineItems, totalGrossEur, totalNetEur };
  };

  return {
    targets: SPARK_128GB_TARGETS,
    feeFormula: 'Direktlink: 12,9 % + 0,77 € pro Kauf (10 % Gumroad + 0,47 € + ~2,9 % + 0,30 € Payment) · Discover: 30 % pauschal',
    tiers,
    mixPlan: {
      partner128: calcMixNet({ vault: 22, kitchen: 42, duo: 30, single: 45, service: 2 }),
      founders128: calcMixNet({ vault: 35, kitchen: 60, duo: 40, single: 60, service: 3 })
    },
    checkoutUpsellPlaybook: [
      'In Gumroad → Checkout → Upsells: Beim Kauf jedes 9–19 € Einzelbuchs automatisch das „Kitchen-Komplett-Paket“ (oder „Studio, MIDI & AI Vault“) mit 15 € Sofort-Rabatt im Warenkorb anbieten.',
      'Für alle kostenlosen 0-€-Leseproben-Downloader einen automatischen E-Mail-Workflow (Tag 1: Leseprobe + 10-Min-Mix-Check; Tag 3: Brücken-Angebot auf das 42-€-Komplettpaket) aktivieren.',
      'Nach Ablauf von NOBIS23LAUNCH (heute 23:59) Preise nicht zurück auf 2,70 € lassen, sondern das 42-€-Paket & den 119-€-Vault als Hauptanker auf dem Home-Tab pinnen.'
    ]
  };
}

export const SPOTIFY_RELEASES = [
  {
    id: 'widerspruch23-yuga-i',
    artist: 'Widerspruch23',
    artistUrl: 'https://open.spotify.com/artist/7at12xzRatvgeR29oi60it',
    title: 'Yuga I',
    type: 'Single',
    releaseDate: '2026-11-21',
    bpm: 165,
    key: 'h-Moll',
    duration: '8:43',
    upc: '700074641115',
    albumUrl: 'https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv',
    appleMusicUrl: 'https://music.apple.com/us/album/yuga-i-single/6837671918',
    hyperFollowUrl: 'https://distrokid.com/hyperfollow/widerspruch23/yuga-i',
    tracks: [
      { title: 'Yuga I', duration: '8:43', url: 'https://open.spotify.com/track/6DrzepcBSQ2526EkHhufu6' }
    ],
    angle: '100 % eigene C++-VST3-Synthese (SHIFT23), 0 Fremd-Samples, 3+1-Dramaturgie, langes Breakdown & Oktav-Finale.'
  },
  {
    id: 'mentalshift23-morgenlicht',
    artist: 'MentalShift23',
    artistUrl: 'https://open.spotify.com/artist/6Wg761ae2Igsz1vbnQx4g3',
    title: 'Frei wie das Morgenlicht',
    type: 'EP',
    releaseDate: '2026-11-21',
    bpm: null,
    key: null,
    duration: '24:52',
    upc: null,
    albumUrl: 'https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo',
    appleMusicUrl: null,
    hyperFollowUrl: null,
    tracks: [
      { title: 'Glas und Himmel /Freedom/IBK/2k26', duration: '5:17', url: 'https://open.spotify.com/track/5eDNLYKwkUO2Ji0ZcUCfd2' },
      { title: 'Compression Breakthrough', duration: '5:04', url: 'https://open.spotify.com/track/1erbmkkzLk3hLJq7L8Er4d' },
      { title: 'The Final Frontier 23', duration: '5:21', url: 'https://open.spotify.com/track/19KJCGsYHFdXL05GjbQHGz' },
      { title: 'Der finale Schritt', duration: '4:47', url: 'https://open.spotify.com/track/59xhoew6uSnI7HQcoXAU50' },
      { title: 'Compression Breakthrough Second Push', duration: '4:22', url: 'https://open.spotify.com/track/1uAyEB6YiVbAE2l0lRXugn' }
    ],
    angle: 'Fünf hoffnungsvolle, melodisch-treibende Elektronik-Tracks mit deutschen Texten über Aufbruch und Weite.'
  }
];

export const SOUNDCLOUD_PROFILES = [
  {
    handle: 'nobis23',
    name: 'NOBIS23',
    url: 'https://soundcloud.com/nobis23',
    followers: 215,
    trackCount: 23,
    currentBioLinksCount: 0,
    recommendedBioDe: 'Underground Hybrid & Mental Tekno (160–180 BPM · h-Moll) aus Tirol. 100 % eigene Synthese mit selbstgebauten VST3-Plugins (SHIFT23). Releases als Widerspruch23 auf Spotify & 15 Producer-Bücher in der Werkstatt:',
    recommendedWebLinks: [
      { label: 'Werkstatt & 15 Kitchen-Bücher', url: 'https://nobis23-werkstatt.netlify.app/#buecher' },
      { label: 'Spotify – Widerspruch23 (Yuga I)', url: 'https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv' },
      { label: 'Leseprobe & Alle Studio-PDFs', url: 'https://nobis23-werkstatt.netlify.app/' }
    ],
    topTracks: [
      { title: 'Für Uns [162]', plays: 20457, url: 'https://soundcloud.com/nobis23/wir', recommendedBuyTitle: '15 Studio-Bücher & Leseprobe', recommendedBuyUrl: 'https://nobis23-werkstatt.netlify.app/#buecher' },
      { title: 'Die Tränen des Phoenix [155]', plays: 450, url: 'https://soundcloud.com/nobis23/phoenix-155', recommendedBuyTitle: 'Auf Spotify: Yuga I', recommendedBuyUrl: 'https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv' },
      { title: 'Die Stille davor [162]', plays: 439, url: 'https://soundcloud.com/nobis23/die-stille-davor-162', recommendedBuyTitle: 'Arrangement & Mix Kitchen', recommendedBuyUrl: 'https://nobis23-werkstatt.netlify.app/#buecher' },
      { title: 'Die Rache der Fraktale Mastered', plays: 248, url: 'https://soundcloud.com/nobis23/fraktalrache', recommendedBuyTitle: 'Sound Design & VST3 Werkstatt', recommendedBuyUrl: 'https://nobis23-werkstatt.netlify.app/#plugins' },
      { title: 'Kleine Seele', plays: 227, url: 'https://soundcloud.com/nobis23/kleine-seele', recommendedBuyTitle: 'Mastering & Mix Kitchen', recommendedBuyUrl: 'https://nobis23-werkstatt.netlify.app/#buecher' }
    ]
  },
  {
    handle: 'mentalshift23',
    name: 'MentalShift23',
    url: 'https://soundcloud.com/mentalshift23',
    followers: 1656,
    trackCount: 360,
    currentBioLinksCount: 1,
    recommendedBioDe: 'Acid · Hybrid · Melodic Tekno aus Tirol (1.650+ Follower). Neue 5-Track-EP „Frei wie das Morgenlicht“ jetzt auf Spotify + 15 Studio-Rezeptbücher & eigene Synths in der Werkstatt:',
    recommendedWebLinks: [
      { label: 'Spotify – Frei wie das Morgenlicht (EP)', url: 'https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo' },
      { label: 'Werkstatt & 15 Kitchen-Bücher', url: 'https://nobis23-werkstatt.netlify.app/#buecher' },
      { label: 'NOBIS23 Qualitäts-Kanal', url: 'https://soundcloud.com/nobis23' }
    ],
    topTracks: [
      { title: 'Spartas Order [180] (New Master)', plays: 3061, url: 'https://soundcloud.com/mentalshift23/spartas-order-180-new-mastered-version-flac', recommendedBuyTitle: 'Mix & Producer Kitchen', recommendedBuyUrl: 'https://nobis23-werkstatt.netlify.app/#buecher' },
      { title: 'The Legend Of Tekno [170]', plays: 1410, url: 'https://soundcloud.com/mentalshift23/the-legend-of-tekno-170', recommendedBuyTitle: 'Ableton & Sound Design Kitchen', recommendedBuyUrl: 'https://nobis23-werkstatt.netlify.app/#buecher' },
      { title: 'The Final Frontier 23', plays: 1248, url: 'https://soundcloud.com/mentalshift23/the-final-frontier-23', recommendedBuyTitle: 'Jetzt auf Spotify hören', recommendedBuyUrl: 'https://open.spotify.com/track/19KJCGsYHFdXL05GjbQHGz' },
      { title: 'Glas und Himmel /Freedom/IBK/2k26', plays: 175, url: 'https://soundcloud.com/mentalshift23/glas-und-himmel-freedom-ibk', recommendedBuyTitle: 'Ganze EP auf Spotify', recommendedBuyUrl: 'https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo' }
    ]
  },
  {
    handle: 'pcf23',
    name: 'PCF23 (Archiv-Brücke)',
    url: 'https://soundcloud.com/pcf23',
    followers: 600,
    trackCount: 400,
    currentBioLinksCount: 0,
    recommendedBioDe: 'Archiv (~400 Tracks · 750.000+ Plays). Neue Releases & eigene VST3-Synths jetzt unter NOBIS23, Widerspruch23 & MentalShift23:',
    recommendedWebLinks: [
      { label: 'NOBIS23 auf SoundCloud', url: 'https://soundcloud.com/nobis23' },
      { label: 'Spotify – Widerspruch23 & MentalShift23', url: 'https://nobis23-werkstatt.netlify.app/#streaming' }
    ],
    topTracks: []
  }
];

export const DIAGNOSED_BOTTLENECKS = [
  {
    id: 'leak-1-werkstatt-discount-and-spotify',
    severity: 'KRITISCH (Lokal bereits behoben – bereit für Deploy)',
    title: 'nobis23-werkstatt.netlify.app hatte 0 Spotify-Links & übergab NOBIS23LAUNCH nicht an Gumroad',
    impact: 'Besucher sahen auf deiner Karte „5,70 €“, landeten nach dem Klick auf Gumroad aber bei vollen „19,00 €“ (Preisschock = Kaufabbruch). Zudem zählten lokale MP3s 0 Spotify-/SoundCloud-Plays.',
    fixStatus: 'FIXED_LOCALLY',
    actionUnder2Min: 'Nach deiner Freigabe 1-Klick-Deploy von nobis23-werkstatt ausführen (alle 15 Bücher öffnen jetzt direkt mit /NOBIS23LAUNCH + Spotify-Player + 6 SoundCloud-Direktkarten + 0-€-Leseprobe).'
  },
  {
    id: 'leak-2-gumroad-empty-home-tab',
    severity: 'HOCH (60-Sekunden-Klick in Gumroad)',
    title: 'Auf nobis23.gumroad.com zeigt der Standard-Reiter „Home“ 0 Produkte (nur 2 Posts)',
    impact: 'Wer direkt auf https://nobis23.gumroad.com klickt, sieht eine fast leere Seite ohne Bücher, solange er nicht oben auf den zweiten Tab „Black Week -70%“ klickt.',
    fixStatus: 'READY_FOR_MANUAL_CLICK',
    actionUnder2Min: 'In Gumroad → Profile → „Home“-Tab die Sektion „Products“ aktivieren (oder den „Black Week“-Tab nach ganz links auf Position 1 ziehen).'
  },
  {
    id: 'leak-3-gumroad-stripe-payout-address',
    severity: 'WICHTIG (Auszahlungs-Schutz)',
    title: 'Stripe-Dokumenten-Hinweis bei Gumroad-Auszahlungen + Zuverdienst-Check',
    impact: 'Der Checkout für Käufer ist aktiv und funktioniert (verifiziert: 6,84 € inkl. USt.), aber Gumroad meldete eine Adress-Abweichung im Stripe-Nachweis für deine Auszahlung.',
    fixStatus: 'CHECK_REQUIRED',
    actionUnder2Min: 'Unter gumroad.com/settings/payments Adresse exakt mit Meldezettel/Kontoauszug abgleichen; vor größerer gewerblicher Skalierung Zuverdienstgrenze kurz mit PVA/AK abklären.'
  },
  {
    id: 'leak-4-mentalshift-old-gumroad',
    severity: 'HOCH (1.656 SoundCloud-Follower klicken dorthin)',
    title: 'mentalshift23.netlify.app verlinkt noch auf feichtinger7.gumroad.com & hat 0 Spotify-Links',
    impact: 'Dein größter SoundCloud-Kanal (1.656 Follower) schickt Hörer auf mentalshift23.netlify.app – dort führt der Shop-Link ins alte Gumroad-Konto und deine neue Spotify-EP fehlt komplett.',
    fixStatus: 'SNIPPET_READY',
    actionUnder2Min: 'Fertigen HTML-Linkblock (unten kopierbar) in mentalshift23 einsetzen oder auf nobis23-werkstatt.netlify.app/#streaming verlinken.'
  },
  {
    id: 'leak-5-soundcloud-20k-dead-end',
    severity: 'HOCH (0,00 € Sofort-Hebel auf 20.457 Plays)',
    title: '„Für Uns [162]“ (20.457 Plays) & soundcloud.com/nobis23 haben 0 Bio-Links & 0 Buy-Links',
    impact: 'Über 20.000 Hörer hatten unter der Wellenform keinen „Kaufen / Spotify“-Button. Außerdem: Die SoundCloud-PNs von „James S. Potter Potter“ & „Afrin Akther“ sind klassische Promo-Bot-Scams – strikt ignorieren!',
    fixStatus: 'COPY_PASTE_READY',
    actionUnder2Min: 'In Tab 3 mit 1 Klick Bio + Buy-Links kopieren und von mentalshift23 (1.656) + pcf23 (600) deine neuen Releases reposten.'
  }
];
