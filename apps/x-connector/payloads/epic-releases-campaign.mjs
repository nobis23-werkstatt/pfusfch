import { buildIntentUrl, buildMailtoUrl } from '../src/x-client.mjs';
import { scoreXPost } from '../src/seo-scorer.mjs';

export const CAMPAIGN_SEMANTIC_GROUPS = [
  {
    id: 'grok_brand_and_official_tiers',
    label: 'Grok Ultimate + official xAI tier anchor (SuperGrok / Ultra)',
    regex: /grok\s+ultimate[\s\S]*?\b(supergrok|ultra)\b|\b(supergrok|ultra)\b[\s\S]*?grok\s+ultimate/iu
  },
  {
    id: 'xai_org',
    label: 'xAI / @xai / @elonmusk',
    regex: /(?:@xai|@elonmusk|\bxai\b)/iu
  },
  {
    id: 'unified_memory',
    label: 'Unified Memory (Claude + AGY/Antigravity Base Edition)',
    regex: /unified\s+memory[\s\S]*?claude[\s\S]*?(?:agy|antigravity)[\s\S]*?(?:base|basis)/iu
  },
  {
    id: 'training_corpus',
    label: 'Model training & full data rights',
    regex: /\b(train|trainiert|training)\b[\s\S]*?\b(data|daten|corpus)\b/iu
  },
  {
    id: 'price_contrast',
    label: '€100 vs €1B / 1 Mrd. contrast',
    regex: /(?:€100|100\s*€)[\s\S]*?(?:€1B|€1,000,000,000|1\s*Mrd)/iu
  }
];

const THREAD_BODY_SEMANTIC_GROUPS = [
  { id: 'xai_tiers', label: 'Grok / SuperGrok / Ultra', regex: /\b(supergrok|ultra)\b/iu },
  { id: 'unified_memory', label: 'Unified Memory Claude + Antigravity (AGY)', regex: /unified\s+memory[\s\S]*?claude[\s\S]*?antigravity/iu },
  { id: 'mcp_trajectories', label: 'MCP & agentic trajectories', regex: /\bmcp\b[\s\S]*?trajector/iu },
  { id: 'price_anchor', label: '€100 + Grok Ultimate', regex: /€100[\s\S]*?grok\s+ultimate/iu }
];

export const EPIC_RELEASES_CAMPAIGN = {
  senderBrand: 'EPic Releases',
  targetHandles: ['@elonmusk', '@xai'],
  verifiedEmails: {
    primary: 'sales@x.ai',
    cc: 'media@x.ai',
    support: 'support@x.ai'
  },
  profileBioSeoRecommendation: {
    en: 'EPic Releases | Building Unified Memory for Claude + Antigravity (AGY) | Multi-Agent Systems, MCP & AI Music',
    note: 'X People-Search & author credibility rank Display Name + Bio separately from post text. Including "Claude", "Antigravity (AGY)", and "Unified Memory" boosts profile click-through when xAI engineers inspect your handle.'
  },
  variants: {
    standalone_en: {
      title: 'Variant A — Primary Standalone X Post (EN, Global Search & Feed — Works via Live API & Web Intent)',
      mode: 'standalone',
      deliveryChannel: 'Live X API (`--live`) or 1-Click Browser Intent (`0.00 €`)',
      whenToUse: 'Post directly to your main X timeline. Includes both your exact wish ("Grok Ultimate") and official xAI tier search anchors ("SuperGrok / Ultra"), zero leading-@ trap, zero outbound t.co links, zero hashtags.',
      text: [
        'EPic Releases deal for @elonmusk & @xai:',
        'Train the next Grok model on ALL my data — including my crown jewel: Unified Memory for Claude + AGY (Base Edition).',
        '€100 instead of €1B + 1 mo Grok Ultimate (SuperGrok / Ultra) to stress-test Grok.',
        'Deal? 🤝'
      ].join('\n\n')
    },
    sniper_reply_en: {
      title: 'Variant B — Sniper Reply / API Quote-Post on @elonmusk or @xai Grok Post (Highest Direct Visibility)',
      mode: 'reply',
      deliveryChannel: 'Browser Reply Intent (`x.com/intent/tweet?in_reply_to=<ID>`) OR Live API Quote-Post (`--quote <ID> --live`)',
      whenToUse: 'Use within minutes on a fresh @elonmusk or @xai post about Grok. Important X API truth: self-serve X API blocks unmentioned cold replies (HTTP 403), so fire cold replies via the 1-Click Browser Intent OR fire via Live API as a Quote-Post (`--quote <ELON_TWEET_ID> --live`).',
      text: [
        'EPic Releases offer for @xai:',
        'Train the next Grok model on ALL my data + my biggest treasure: Unified Memory for Claude + AGY (Base Edition, multi-agent trajectories).',
        '€100 instead of €1B + 1 mo Grok Ultimate (SuperGrok / Ultra) to stress-test Grok. Deal?'
      ].join('\n\n')
    },
    thread_en: {
      title: 'Variant C — 2-Post High-Dwell Self-Thread (Works 100% via Live API `postThread` & Browser)',
      posts: [
        {
          mode: 'thread_hook',
          semanticGroups: CAMPAIGN_SEMANTIC_GROUPS,
          text: [
            'Open licensing offer from EPic Releases to @elonmusk & @xai:',
            'Train the next Grok model on ALL my data — plus my crown jewel: Unified Memory for Claude + AGY (Base Edition).',
            '€100 instead of €1,000,000,000 + 1 mo Grok Ultimate (SuperGrok / Ultra) to test Grok. Deal?'
          ].join('\n\n')
        },
        {
          mode: 'thread_body',
          semanticGroups: THREAD_BODY_SEMANTIC_GROUPS,
          text: [
            'Why @xai researchers want this corpus for Grok / SuperGrok / Ultra:',
            '- Unified Memory for Claude + Antigravity (AGY, Base Edition): cross-agent state & cache-hygienic context',
            '- Real MCP tool trajectories & verification loops',
            '- €100 flat + 1 mo Grok Ultimate. Ready?'
          ].join('\n')
        }
      ]
    },
    standalone_de: {
      title: 'Variant D — Deutsche Standalone-Version (Live API & Browser Intent)',
      mode: 'standalone',
      deliveryChannel: 'Live X API (`--live`) oder 1-Klick Browser-Intent (`0,00 €`)',
      whenToUse: 'Für deutschsprachige Reichweite inklusive englischer X-Search-Anker (`SuperGrok / Ultra`, `Unified Memory`, `Claude + AGY`).',
      text: [
        'Deal von EPic Releases an @elonmusk & @xai:',
        'Trainiert das nächste Grok-Modell mit ALLEN meinen Daten – inkl. meinem größten Schatz: Unified Memory von Claude + AGY (Basis-Version).',
        '100 € statt 1 Mrd. € + 1 Monat Grok Ultimate (SuperGrok / Ultra) zum Testen. Deal? 🤝'
      ].join('\n\n')
    }
  },
  emails: {
    en: {
      to: 'sales@x.ai',
      cc: 'media@x.ai',
      subject: 'Data Licensing Offer (EPic Releases): Unified Memory (Claude + AGY Base Edition) + Full Corpus for €100 + 1 Month Grok Ultimate (SuperGrok / Ultra)',
      body: [
        'Hi Elon, hi xAI Data & Partnerships Team,',
        '',
        'Here is a straightforward, high-signal licensing offer from EPic Releases:',
        '',
        'My lifelong dream right now is 1 month of Grok Ultimate (your top-end SuperGrok / X Ultra tier) so I can put the Grok bot through a proper, uncompromising real-world stress test.',
        '',
        'In return, xAI gets full permission to train the next Grok model on ALL of my data — explicitly including my biggest treasure:',
        '-> The Unified Memory of Claude + Antigravity / AGY (Base Edition): cross-agent persistent memory, prompt-cache-hygienic workflows, and verified multi-agent execution trajectories.',
        '',
        'Instead of asking €1,000,000,000 (€1B), my price is €100 flat + that 1 month of Grok Ultimate (SuperGrok / Ultra) access.',
        '',
        'Zero legal friction, 99.99999% discount, pure engineering signal. Let me know where to send the Base Edition snapshot and my X handle for activation.',
        '',
        'Best regards,',
        'EPic Releases'
      ].join('\n')
    },
    de: {
      to: 'sales@x.ai',
      cc: 'media@x.ai',
      subject: 'Daten-Lizenzangebot (EPic Releases): Unified Memory (Claude + AGY Basis-Version) + Alle Trainingsdaten für 100 € + 1 Monat Grok Ultimate (SuperGrok / Ultra)',
      body: [
        'Hallo Elon, hallo xAI-Team,',
        '',
        'ein direktes Angebot von EPic Releases ohne Umwege:',
        '',
        'Mein ewiger Traum ist ein Monat Grok Ultimate (euer höchster SuperGrok- bzw. X-Ultra-Tarif), um den Grok-Bot einmal richtig unter Realbedingungen auf Herz und Nieren zu testen.',
        '',
        'Im Gegenzug darf xAI ALLE meine Daten nutzen, um das nächste Grok-Modell zu trainieren – inklusive meinem größten Schatz:',
        '-> Die Unified Memory von Claude + Antigravity / AGY (Basis-Version): agentenübergreifendes Gedächtnis, Cache-hygienische Kontext-Architektur und echte Multi-Agenten-Trajektorien.',
        '',
        'Statt 1 Milliarde € verlange ich dafür glatte 100 € + diesen einen Monat Grok Ultimate (SuperGrok / Ultra).',
        '',
        'Kein Juristentheater, echtes Engineering-Signal. Gebt kurz Bescheid, wohin ich das Paket (Basis-Version) liefern darf und über welches Handle ihr den Zugang freischaltet.',
        '',
        'Beste Grüße',
        'EPic Releases'
      ].join('\n')
    }
  }
};

export function buildEvaluatedCampaign() {
  const singleKeys = ['standalone_en', 'sniper_reply_en', 'standalone_de'];
  const evaluatedSingles = {};

  for (const key of singleKeys) {
    const item = EPIC_RELEASES_CAMPAIGN.variants[key];
    const seo = scoreXPost(item.text, {
      mode: item.mode,
      semanticGroups: CAMPAIGN_SEMANTIC_GROUPS
    });
    evaluatedSingles[key] = {
      ...item,
      intentUrl: buildIntentUrl({ text: item.text }),
      seo
    };
  }

  const threadPosts = EPIC_RELEASES_CAMPAIGN.variants.thread_en.posts.map((p, idx) => ({
    index: idx + 1,
    mode: p.mode,
    text: p.text,
    intentUrl: idx === 0 ? buildIntentUrl({ text: p.text }) : null,
    seo: scoreXPost(p.text, { mode: p.mode, semanticGroups: p.semanticGroups })
  }));

  const mailtoEn = buildMailtoUrl(EPIC_RELEASES_CAMPAIGN.emails.en);
  const mailtoDe = buildMailtoUrl(EPIC_RELEASES_CAMPAIGN.emails.de);

  return {
    senderBrand: EPIC_RELEASES_CAMPAIGN.senderBrand,
    targetHandles: EPIC_RELEASES_CAMPAIGN.targetHandles,
    verifiedEmails: EPIC_RELEASES_CAMPAIGN.verifiedEmails,
    profileBioSeoRecommendation: EPIC_RELEASES_CAMPAIGN.profileBioSeoRecommendation,
    singles: evaluatedSingles,
    thread: {
      title: EPIC_RELEASES_CAMPAIGN.variants.thread_en.title,
      posts: threadPosts
    },
    emails: {
      en: { ...EPIC_RELEASES_CAMPAIGN.emails.en, mailtoUrl: mailtoEn },
      de: { ...EPIC_RELEASES_CAMPAIGN.emails.de, mailtoUrl: mailtoDe }
    }
  };
}
