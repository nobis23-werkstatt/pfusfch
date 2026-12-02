import { buildIntentUrl, buildMailtoUrl } from '../src/x-client.mjs';
import { scoreXPost } from '../src/seo-scorer.mjs';

export const GROWTH_HOOK_SEMANTIC_GROUPS = {
  gumroad_mix_de: [
    { id: 'kitchen_brand', label: 'Mix Kitchen / Producer Kitchen', regex: /\b(Mix\s+Kitchen|Producer\s+Kitchen)\b/iu },
    { id: 'studio_numbers', label: 'Concrete dB / Mix metrics (-10 dB / -6 dB)', regex: /-10\s*dB[\s\S]*?-6/iu },
    { id: 'discount_anchor', label: '70% Cyber Monday / 5,70 € anchor', regex: /70\s*%[\s\S]*?(?:5,70\s*€|2,70\s*€)/iu }
  ],
  gumroad_ai_en: [
    { id: 'kitchen_en', label: 'Producer Kitchen / Mother of God Kitchen', regex: /\b(Producer\s+Kitchen|Mother\s+of\s+God\s+Kitchen)\b/iu },
    { id: 'tools_en', label: 'Ableton Live 12 / Claude / Suno', regex: /\bAbleton\b[\s\S]*?\b(Claude|Suno)\b/iu },
    { id: 'price_en', label: '70% off / €2.70 entry anchor', regex: /70%[\s\S]*?€2\.70/iu }
  ],
  spotify_sc_de: [
    { id: 'artists_de', label: 'Widerspruch23 / NOBIS23', regex: /(?=[\s\S]*\bWiderspruch23\b)(?=[\s\S]*\bNOBIS23\b)/iu },
    { id: 'synth_dna', label: '165 BPM + SHIFT23 VST3 / 0 Samples', regex: /(?=[\s\S]*\b165\s*BPM\b)(?=[\s\S]*\bSHIFT23\b)/iu },
    { id: 'plays_proof', label: '20.400+ SoundCloud Plays + Spotify Yuga I', regex: /(?=[\s\S]*20\.400\+)(?=[\s\S]*\bSpotify\b)(?=[\s\S]*\bYuga\s+I\b)/iu }
  ],
  spotify_sc_en: [
    { id: 'artists_en', label: 'Widerspruch23 / MentalShift23 / NOBIS23', regex: /(?=[\s\S]*\bWiderspruch23\b)(?=[\s\S]*\bMentalShift23\b)/iu },
    { id: 'vst_spec', label: 'C++ VST3 SHIFT23 + 165 BPM', regex: /(?=[\s\S]*\bVST3\b)(?=[\s\S]*\bSHIFT23\b)(?=[\s\S]*\b165\s*BPM\b)/iu },
    { id: 'platforms_en', label: 'Spotify + SoundCloud 20,400+ plays', regex: /(?=[\s\S]*\bSpotify\b)(?=[\s\S]*\bSoundCloud\b)/iu }
  ]
};

export const NOBIS23_GROWTH_CAMPAIGN = {
  campaignId: 'nobis23-gumroad-spotify-soundcloud',
  brand: 'NOBIS23 · Widerspruch23 · MentalShift23',
  discountCode: 'NOBIS23LAUNCH',
  saleEndsIso: '2026-11-30T23:59:59+01:00',
  threads: {
    gumroad_mix_de: {
      title: 'Thread 1 (DE) — Mix-Rezept Hook → Gumroad −70 % Checkout (5,70 € / 2,70 €)',
      goal: 'Gumroad-Käufe über echten Studio-Mehrwert (10-Minuten-Rohmix)',
      posts: [
        {
          mode: 'thread_hook',
          semanticGroups: GROWTH_HOOK_SEMANTIC_GROUPS.gumroad_mix_de,
          text: [
            'Dein Track klingt im Studio fett und im Auto nach Brei:',
            'Alle Fader auf 0, Kick auf -10 dB, Bass dazu, Summe bei -6 dB in Mono prüfen.',
            'Cyber Monday (70 % Rabatt): Alle 15 Kitchen-Bücher ab 2,70 € (Mix Kitchen 5,70 €).',
            'Wo kippt dein Mix?'
          ].join('\n\n')
        },
        {
          mode: 'thread_body',
          keywords: ['NOBIS23LAUNCH', 'Mix Kitchen', 'Producer Kitchen'],
          text: [
            'Direktlinks mit 70 % Rabattcode NOBIS23LAUNCH (automatisch abgezogen):',
            '- Mix Kitchen (5,70 €): https://nobis23.gumroad.com/l/mix-kitchen/NOBIS23LAUNCH',
            '- Producer Kitchen (2,70 €): https://nobis23.gumroad.com/l/producer-kitchen/NOBIS23LAUNCH',
            'Welches Rezept brauchst du?'
          ].join('\n')
        }
      ]
    },
    gumroad_ai_en: {
      title: 'Thread 2 (EN) — Producer & AI Workflow Hook → Gumroad −70 % Cyber Monday (€2.70)',
      goal: 'International Gumroad impulse buyers (Ableton, Suno, Prompt & Script Kitchen)',
      posts: [
        {
          mode: 'thread_hook',
          semanticGroups: GROWTH_HOOK_SEMANTIC_GROUPS.gumroad_ai_en,
          text: [
            'Most music & AI guides hide 3 useful numbers in 200 pages of filler.',
            'I built 15 one-page-per-recipe studio books for Ableton, Suno, Python & Claude.',
            'Cyber Monday (70% off): Producer Kitchen €2.70, Mother of God Kitchen €6.90.',
            'Which workflow stalls you?'
          ].join('\n\n')
        },
        {
          mode: 'thread_body',
          keywords: ['NOBIS23LAUNCH', 'Producer Kitchen', 'Gumroad'],
          text: [
            '70% code NOBIS23LAUNCH pre-applied on Gumroad (no subscription):',
            '- Producer Kitchen (€2.70): https://nobis23.gumroad.com/l/producer-kitchen/NOBIS23LAUNCH',
            '- All 15 books & 0€ sample: https://nobis23-werkstatt.netlify.app/#buecher',
            'Want the Ableton or Suno one first?'
          ].join('\n')
        }
      ]
    },
    spotify_sc_de: {
      title: 'Thread 3 (DE) — 100 % eigene VST3-Synthese → Spotify („Yuga I“) & SoundCloud Plays',
      goal: 'Organische Spotify-Streams + Followers & SoundCloud-Plays (DACH Tekno-Szene)',
      posts: [
        {
          mode: 'thread_hook',
          semanticGroups: GROWTH_HOOK_SEMANTIC_GROUPS.spotify_sc_de,
          text: [
            '0 Fremd-Samples, 165 BPM h-Moll, gebaut mit meinem eigenen Synth SHIFT23:',
            'Nach 20.400+ Plays für NOBIS23 auf SoundCloud ist jetzt Yuga I von Widerspruch23 auf Spotify draußen.',
            '8:43 Minuten Reise statt 2-Minuten-Fastfood.',
            'Hörst du im Club lieber Walze oder langes Breakdown?'
          ].join('\n\n')
        },
        {
          mode: 'thread_body',
          keywords: ['Yuga I', 'Morgenlicht', 'SoundCloud'],
          text: [
            'Hier direkt reinhören (Spotify & SoundCloud):',
            '- Widerspruch23 – Yuga I: https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv',
            '- MentalShift23 – Morgenlicht EP: https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo',
            '- SoundCloud (20k+ Plays): https://soundcloud.com/nobis23/wir',
            'Wie wirkt Takt 305?'
          ].join('\n')
        }
      ]
    },
    spotify_sc_en: {
      title: 'Thread 4 (EN) — Custom C++ VST3 Synth → Spotify & SoundCloud Underground Tekno',
      goal: 'Global Tekno / Synth-Dev listeners on Spotify & SoundCloud',
      posts: [
        {
          mode: 'thread_hook',
          semanticGroups: GROWTH_HOOK_SEMANTIC_GROUPS.spotify_sc_en,
          text: [
            'Coded my own C++ VST3 synth SHIFT23 for 165 BPM Tekno with zero sample packs:',
            'After 20,400+ SoundCloud plays on NOBIS23, Widerspruch23 & MentalShift23 are live on Spotify.',
            'Pure MIDI + custom DSP.',
            'Curious how a 0-sample kick hits?'
          ].join('\n\n')
        },
        {
          mode: 'thread_body',
          keywords: ['Yuga I', 'Spotify', 'SoundCloud'],
          text: [
            'Listen & compare the two sides (Spotify + SoundCloud):',
            '- Widerspruch23 – Yuga I (Spotify): https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv',
            '- MentalShift23 5-Track EP: https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo',
            '- NOBIS23 on SoundCloud: https://soundcloud.com/nobis23/fraktalrache',
            'Team dark or melodic?'
          ].join('\n')
        }
      ]
    }
  },
  radioAndCuratorEmails: {
    fm4_soundpark_de: {
      to: 'fm4@orf.at',
      subject: 'Tiroler Elektronik-Release: Widerspruch23 – „Yuga I“ (165 BPM, 100 % eigene C++-VST3-Synthese)',
      body: [
        'Hallo liebes FM4-Team (Soundpark / La Boum De Luxe),',
        '',
        'ich bin Paul aus Schwaz in Tirol und produziere elektronische Musik mit zwei selbst in C++ geschriebenen VST3-Plugins (SHIFT23 & SHIFT23 FX – null Fremd-Samples, reine Synthese).',
        '',
        'Gerade sind zwei gegensätzliche Releases von mir erschienen:',
        '1) Widerspruch23 – „Yuga I“ (165 BPM, h-Moll, 8:43, melancholischer Underground/Mental Tekno):',
        '   Spotify: https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv',
        '   SoundCloud (inkl. NOBIS23 „Für Uns [162]“ mit 20.400+ Plays): https://soundcloud.com/nobis23',
        '',
        '2) MentalShift23 – EP „Frei wie das Morgenlicht“ (5 Tracks, deutschsprachiger Melodic Techno):',
        '   Spotify: https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo',
        '',
        'Einblick in die selbstgebauten Synths & Hörlabor: https://nobis23-werkstatt.netlify.app/',
        '',
        'WAV-Master (24 Bit / 44,1 kHz) schicke ich euch jederzeit gern direkt zu. Danke fürs Reinhören!',
        '',
        'Herzliche Grüße aus Schwaz',
        'Paul (NOBIS23 / Widerspruch23 / MentalShift23)'
      ].join('\n')
    },
    freirad_innsbruck_de: {
      to: 'programm@freirad.at',
      subject: 'Elektronische Musik aus Schwaz für euer Programm: Widerspruch23 & MentalShift23',
      body: [
        'Hallo liebes FREIRAD-Team in Innsbruck,',
        '',
        'ich produziere hier in Schwaz elektronische Musik zwischen treibendem Underground-Tekno (mit selbst programmierten VST3-Synthesizern, komplett ohne Samples) und melodischem Techno mit deutschen Texten.',
        '',
        'Frisch veröffentlicht:',
        '- Widerspruch23 – „Yuga I“ (Single, 8:43): https://open.spotify.com/album/1dVxLuPm4smGnrjh8p4Tzv',
        '- MentalShift23 – EP „Frei wie das Morgenlicht“ (5 Titel): https://open.spotify.com/album/29pcqq0WX0p4ekHx7AtFwo',
        '- SoundCloud-Katalog (NOBIS23 & MentalShift23): https://soundcloud.com/nobis23 | https://soundcloud.com/mentalshift23',
        '',
        'Falls eine eurer Elektronik- oder Musiksendungen Lust auf Tiroler Eigenproduktionen (WAV/FLAC oder kurzes Werkstatt-Gespräch über eigene Synth-Programmierung) hat, freue ich mich riesig über eine Nachricht!',
        '',
        'Liebe Grüße aus Schwaz',
        'Paul'
      ].join('\n')
    }
  }
};

export function buildEvaluatedGrowthCampaign() {
  const evaluatedThreads = {};
  for (const [key, thread] of Object.entries(NOBIS23_GROWTH_CAMPAIGN.threads)) {
    const posts = thread.posts.map((p, idx) => {
      const seo = scoreXPost(p.text, {
        keywords: p.keywords,
        mode: p.mode,
        semanticGroups: p.semanticGroups
      });
      return {
        index: idx + 1,
        intentUrl: idx === 0 ? buildIntentUrl({ text: p.text }) : null,
        mode: p.mode,
        replyIntentUrlTemplate: idx > 0 ? buildIntentUrl({ inReplyTo: '__POST_1_ID__', text: p.text }) : null,
        seo,
        text: p.text
      };
    });
    evaluatedThreads[key] = {
      goal: thread.goal,
      posts,
      title: thread.title
    };
  }

  const evaluatedEmails = {};
  for (const [key, mail] of Object.entries(NOBIS23_GROWTH_CAMPAIGN.radioAndCuratorEmails)) {
    evaluatedEmails[key] = {
      ...mail,
      mailtoUrl: buildMailtoUrl(mail)
    };
  }

  return {
    brand: NOBIS23_GROWTH_CAMPAIGN.brand,
    campaignId: NOBIS23_GROWTH_CAMPAIGN.campaignId,
    discountCode: NOBIS23_GROWTH_CAMPAIGN.discountCode,
    emails: evaluatedEmails,
    saleEndsIso: NOBIS23_GROWTH_CAMPAIGN.saleEndsIso,
    threads: evaluatedThreads
  };
}
