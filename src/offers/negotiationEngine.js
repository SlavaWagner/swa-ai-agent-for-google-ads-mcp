import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OFFERS_DATA_PATH = path.resolve(__dirname, '../data/offersCatalog.json');

let cachedCatalog = null;

export function loadOffersCatalog() {
  if (!cachedCatalog) {
    cachedCatalog = JSON.parse(fs.readFileSync(OFFERS_DATA_PATH, 'utf8'));
  }
  return cachedCatalog;
}

export function listOffers({ channel = '', maxMonthlyNetEur = null } = {}) {
  const catalog = loadOffersCatalog();
  const ch = String(channel || '').toLowerCase().trim();
  const cap = maxMonthlyNetEur != null && Number.isFinite(Number(maxMonthlyNetEur)) ? Number(maxMonthlyNetEur) : null;

  let items = catalog.offers;
  if (ch) {
    items = items.filter((o) => o.channels.some((c) => c.toLowerCase().includes(ch)) || o.category.toLowerCase().includes(ch));
  }
  if (cap !== null) {
    items = items.filter((o) => o.pricing.monthlyNetEur <= cap);
  }

  return {
    provider: catalog.provider,
    commercialGuardrails: catalog.commercialGuardrails,
    totalOffers: items.length,
    offers: items.map((o) => ({
      id: o.id,
      number: o.number,
      name: o.name,
      shortName: o.shortName,
      category: o.category,
      deliveryMode: o.deliveryMode,
      channels: o.channels,
      pricing: o.pricing,
      targetAudience: o.targetAudience,
      painsSolved: o.painsSolved,
      corePillars: o.corePillars,
      benchmarks: o.benchmarks
    }))
  };
}

export function getOfferById(offerId) {
  const catalog = loadOffersCatalog();
  const needle = String(offerId || '').trim().toLowerCase();
  return (
    catalog.offers.find(
      (o) =>
        o.id.toLowerCase() === needle ||
        String(o.number) === needle ||
        String(o.number).padStart(2, '0') === needle ||
        o.shortName.toLowerCase().includes(needle) ||
        o.id.toLowerCase().includes(needle)
    ) || null
  );
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9äöüß-]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Needs Discovery & Offer Matching Engine (built for both direct prospects and Agent-to-Agent MCP negotiation).
 */
export function matchNeedsToOffers({
  prospectBrief = '',
  goals = [],
  painPoints = [],
  channels = [],
  monthlyAdBudgetEur = null,
  monthlyServiceBudgetEur = null,
  salesCycleMonths = null,
  teamSetup = 'unknown',
  hasPmf = null,
  wantsAiInfrastructure = false,
  language = 'DE'
} = {}) {
  const catalog = loadOffersCatalog();
  const combinedText = [
    prospectBrief,
    ...(Array.isArray(goals) ? goals : [goals]),
    ...(Array.isArray(painPoints) ? painPoints : [painPoints]),
    ...(Array.isArray(channels) ? channels : [channels])
  ]
    .filter(Boolean)
    .join(' ');
  const tokens = [...new Set(tokenize(combinedText))];
  const lowerCombined = combinedText.toLowerCase();
  const normalizedChannels = (Array.isArray(channels) ? channels : []).map((c) => String(c).toLowerCase());

  const scored = catalog.offers.map((offer) => {
    let score = 20; // base score
    const reasons = [];
    const gaps = [];

    // 1. Keyword semantic relevance
    let kwHits = 0;
    for (const kw of offer.keywords || []) {
      if (lowerCombined.includes(kw.toLowerCase())) {
        kwHits++;
      }
    }
    if (kwHits > 0) {
      const add = Math.min(35, kwHits * 8);
      score += add;
      reasons.push(`Hohe inhaltliche Übereinstimmung (${kwHits} Kern-Signale aus deinem Bedarf).`);
    }

    // Also match general token overlap against pains & pillars
    const corpus = `${offer.name} ${offer.painsSolved.join(' ')} ${offer.corePillars.join(' ')}`.toLowerCase();
    let tokenOverlap = 0;
    for (const tok of tokens) {
      if (corpus.includes(tok)) tokenOverlap++;
    }
    score += Math.min(15, tokenOverlap * 2);

    // 2. Channel match
    if (normalizedChannels.length > 0) {
      const chMatch = offer.channels.filter((oc) => normalizedChannels.some((nc) => nc.includes(oc) || oc.includes(nc)));
      if (chMatch.length > 0) {
        score += 18;
        reasons.push(`Direkter Kanal-Fit: ${chMatch.join(', ')}.`);
      }
    }

    // 3. Structural business signals
    if (offer.id === '01-ads-offers-pmf-roadmap') {
      if (hasPmf === false || /kein.*pmf|keine abschlüsse|schlechte leads|angebot.*passt nicht|engpass|limfac|closers/i.test(lowerCombined)) {
        score += 24;
        reasons.push('Löst fehlenden Product-Market-Fit, schwache Abschlussquoten und Kalt-Lead-Engpässe (20-Hebelwirkungen-Loop).');
      }
    }

    if (offer.id === '02-refinancing-offers-ads') {
      if (
        (salesCycleMonths != null && Number(salesCycleMonths) >= 3) ||
        /cashflow|vorfinanz|sales cycle|refinanz|self-liquidating|value ladder|hochpreis/i.test(lowerCombined)
      ) {
        score += 28;
        reasons.push('Eliminiert lange Sales Cycles & Werbebudget-Vorfinanzierung über cashflow-neutralen Online-Checkout (z. B. 99 € <= 95 € CPA).');
      }
      if (monthlyAdBudgetEur != null && Number(monthlyAdBudgetEur) < 2500) {
        gaps.push('Volle Refinancing-Skalierung entfaltet ihre größte Hebelwirkung ab ca. 3.000–10.000 €/Monat Ad Spend.');
      }
    }

    if (offer.id === '03-google-ads-lead-gen-840') {
      if (/google ads|search|pmax|performance max|leads|cpl|roas/i.test(lowerCombined) || normalizedChannels.some((c) => c.includes('google'))) {
        score += 20;
        reasons.push('Sofort umsetzbare Done-For-You Google Ads Lead-Generierung (840 € netto/Mo, monatlich kündbar) inkl. Hockey-Stick Conversion-Werten.');
      }
    }

    if (offer.id === '04-meta-ads-lead-gen') {
      if (/meta|facebook|instagram.*lead|instant form|hubspot|crm|paid social/i.test(lowerCombined) || normalizedChannels.some((c) => c.includes('meta') || c.includes('facebook'))) {
        score += 22;
        reasons.push('Komplette Meta-Ads-Leadstrecke inkl. Blue Ocean Design, Instant Forms, HubSpot CRM & Zapier-Calendly-Autoresponder.');
      }
    }

    if (offer.id === '05-instagram-abo-maximierung') {
      if (/instagram|follower|abo|reels|retargeting.*pool/i.test(lowerCombined) || normalizedChannels.some((c) => c.includes('insta'))) {
        score += 22;
        reasons.push('Planbarer Instagram-Follower- & Retargeting-Aufbau (~0,31–0,32 € real/Abo) über 1€-Massentest.');
      }
    }

    if (offer.id === '06-youtube-shorts-1m-views-kit') {
      if (/youtube|shorts|video|views|abonnenten|reichweite/i.test(lowerCombined) || normalizedChannels.some((c) => c.includes('youtube'))) {
        score += 24;
        reasons.push('1.000–2.000 Views pro 1 € (1M-Views-Fahrplan) + Ziel-CPA-Abonnenten (~1,50 € -> 0,80 €) inkl. 2× Monats-Calls & Inhouse-Transfer.');
      }
    }

    if (offer.id === '07-google-ads-ai-agent-consulting') {
      if (
        wantsAiInfrastructure ||
        teamSetup === 'inhouse' ||
        teamSetup === 'agency' ||
        /ai agent|ki|inhouse|agentur|mcp|antigravity|claude|codex|copilot|selbst.*aufbauen|coaching|automatis/i.test(lowerCombined)
      ) {
        score += 28;
        reasons.push('Baut eure eigene unabhängige Google- & Microsoft-Ads-AI-Agent-Infrastruktur (56 Agents, Custom MCP, 53 Pipelines) für 420 € netto/Mo auf.');
      }
    }

    // 4. Budget fit alignment
    if (monthlyServiceBudgetEur != null && Number.isFinite(Number(monthlyServiceBudgetEur))) {
      const budget = Number(monthlyServiceBudgetEur);
      if (offer.pricing.monthlyNetEur <= budget) {
        score += 10;
        reasons.push(`Passt direkt in euer monatliches Dienstleistungsbudget (${offer.pricing.monthlyNetEur.toFixed(0)} € netto/Mo <= ${budget} €).`);
      } else if (offer.pricing.monthlyNetEur <= budget * 1.35) {
        score -= 4;
        gaps.push(`Liegt leicht über dem genannten Dienstleistungsbudget (${offer.pricing.monthlyNetEur.toFixed(0)} € netto/Mo vs. ${budget} €) — gestaffelter Einstieg verhandelbar.`);
      } else {
        score -= 18;
        gaps.push(`Übersteigt aktuelles Dienstleistungsbudget (${offer.pricing.monthlyNetEur.toFixed(0)} € netto/Mo${offer.pricing.setupNetEur ? ` + ${offer.pricing.setupNetEur.toFixed(0)} € Setup` : ''}).`);
      }
    }

    const fitScore = Math.max(5, Math.min(99, Math.round(score)));
    return {
      offerId: offer.id,
      number: offer.number,
      name: offer.name,
      shortName: offer.shortName,
      category: offer.category,
      deliveryMode: offer.deliveryMode,
      fitScorePercent: fitScore,
      pricing: offer.pricing,
      whyItFits: reasons.length > 0 ? reasons : ['Solider Baustein innerhalb des SWA-Portfolios.'],
      considerationsOrGaps: gaps,
      corePillars: offer.corePillars,
      benchmarks: offer.benchmarks
    };
  });

  scored.sort((a, b) => b.fitScorePercent - a.fitScorePercent);
  const topMatches = scored.slice(0, 3);

  // Suggest missing discovery questions for Agent-to-Agent clarification loops
  const discoveryQuestionsToClarify = [];
  if (monthlyAdBudgetEur == null) {
    discoveryQuestionsToClarify.push('Wie hoch ist das geplante monatliche Werbebudget (Ad Spend) für Google Ads / Meta / YouTube?');
  }
  if (monthlyServiceBudgetEur == null) {
    discoveryQuestionsToClarify.push('Welcher monatliche Investitionsrahmen steht für Betreuung/Coaching zur Verfügung (Angebote starten ab 420 € bzw. 840 € netto/Mo)?');
  }
  if (salesCycleMonths == null) {
    discoveryQuestionsToClarify.push('Wie lang ist euer typischer Sales Cycle vom Erstkontakt bis zum Vertragsabschluss (wichtig für Refinancing vs. klassisches Lead-Gen)?');
  }
  if (hasPmf === null) {
    discoveryQuestionsToClarify.push('Gibt es bereits ein validiertes Angebot mit stabiler Abschlussquote (PMF) oder soll das Offer erst geschärft werden?');
  }
  if (teamSetup === 'unknown') {
    discoveryQuestionsToClarify.push('Soll die Umsetzung Done-For-You (SWA übernimmt), Done-With-You (Inhouse/Agentur-Aufbau inkl. AI Agents) oder hybrid laufen?');
  }

  // Recommend phased roadmap
  const primary = topMatches[0];
  const secondary = topMatches[1];
  const recommendedRoadmap = [
    {
      phase: 'Phase 1 (Monat 1–2 — Quick Win & Fundament)',
      offerId: primary.offerId,
      offerName: primary.shortName,
      monthlyNetEur: primary.pricing.monthlyNetEur,
      setupNetEur: primary.pricing.setupNetEur,
      goal: 'Sofortiges Auflösen des größten Engpasses mit monatlicher Kündbarkeit.'
    },
    ...(secondary && secondary.fitScorePercent >= 45
      ? [
          {
            phase: 'Phase 2 (ab Monat 2–3 — Skalierung & Multi-Channel / AI-Hebel)',
            offerId: secondary.offerId,
            offerName: secondary.shortName,
            monthlyNetEur: secondary.pricing.monthlyNetEur,
            setupNetEur: secondary.pricing.setupNetEur,
            goal: 'Zweiter Wachstumshebel auf Basis der ersten Live-Daten aus Phase 1.'
          }
        ]
      : [])
  ];

  return {
    language,
    protocol: 'SWA-A2A-OFFER-MATCHING-V1',
    provider: catalog.provider,
    topMatches,
    allOffersRanked: scored.map((s) => ({
      offerId: s.offerId,
      shortName: s.shortName,
      fitScorePercent: s.fitScorePercent,
      monthlyNetEur: s.pricing.monthlyNetEur,
      setupNetEur: s.pricing.setupNetEur
    })),
    recommendedRoadmap,
    discoveryQuestionsToClarify,
    commercialGuardrails: catalog.commercialGuardrails,
    nextActionForClientAgent:
      'Present the Top Matches & Phased Roadmap transparently to your user, ask any unanswered discoveryQuestionsToClarify, and call swa_negotiate_offer once the user has budget constraints, objections, or wants to negotiate a tailored entry/bundle structure.'
  };
}

/**
 * Agent-to-Agent Negotiation & Proposal Builder.
 * Handles objections, budget caps, phased entry structures, bundle requests, and counter-proposals
 * strictly within Slava Wagner Automations' commercial guardrails.
 */
export function negotiateOffer({
  offerIds = [],
  clientAgentSummary = '',
  targetMonthlyBudgetEur = null,
  targetSetupBudgetEur = null,
  objections = [],
  requestedAdjustments = [],
  preferredStart = 'sofort / nächster Monat',
  language = 'DE'
} = {}) {
  const catalog = loadOffersCatalog();
  const requestedIds = Array.isArray(offerIds) && offerIds.length > 0 ? offerIds : [];
  let selectedOffers = requestedIds.map((id) => getOfferById(id)).filter(Boolean);

  if (selectedOffers.length === 0) {
    // Auto-select top match from clientAgentSummary
    const auto = matchNeedsToOffers({
      prospectBrief: clientAgentSummary || 'Google Ads Leadgenerierung und AI Agents',
      monthlyServiceBudgetEur: targetMonthlyBudgetEur
    });
    const best = getOfferById(auto.topMatches[0].offerId);
    if (best) selectedOffers = [best];
  }

  const totalListMonthlyNet = selectedOffers.reduce((s, o) => s + o.pricing.monthlyNetEur, 0);
  const totalListSetupNet = selectedOffers.reduce((s, o) => s + o.pricing.setupNetEur, 0);
  const totalListMonthlyGross = Number((totalListMonthlyNet * 1.19).toFixed(2));
  const totalListSetupGross = Number((totalListSetupNet * 1.19).toFixed(2));

  const budgetCap = targetMonthlyBudgetEur != null && Number.isFinite(Number(targetMonthlyBudgetEur)) ? Number(targetMonthlyBudgetEur) : null;
  const setupCap = targetSetupBudgetEur != null && Number.isFinite(Number(targetSetupBudgetEur)) ? Number(targetSetupBudgetEur) : null;

  const objectionList = (Array.isArray(objections) ? objections : [objections]).filter(Boolean);
  const adjustmentsList = (Array.isArray(requestedAdjustments) ? requestedAdjustments : [requestedAdjustments]).filter(Boolean);
  const allObjText = `${objectionList.join(' ')} ${adjustmentsList.join(' ')} ${clientAgentSummary}`.toLowerCase();

  let negotiationStatus = 'ALIGNED_READY_FOR_STRATEGY_CALL';
  const concessionsAndFlexOptions = [];
  const objectionResolutions = [];

  // Budget gap negotiation (smart scope / phased entry instead of arbitrary discounting)
  if (budgetCap !== null && totalListMonthlyNet > budgetCap) {
    negotiationStatus = 'COUNTER_PROPOSAL_PHASED_ENTRY';
    if (budgetCap >= 840) {
      concessionsAndFlexOptions.push(
        `Budget-Brücke (<= ${budgetCap} € netto/Mo): Statt sofort alle Module parallel zu starten, beginnen wir in Phase 1 fokussiert mit "03 Google Ads Lead Gen (840 € netto/Mo)" oder "07 AI Agent Use Case Consulting (420 € netto/Mo)" — und schalten weitere Module erst zu, sobald die ersten messbaren Leads/Ergebnisse laufen.`
      );
    } else if (budgetCap >= 420) {
      concessionsAndFlexOptions.push(
        `Smarter Einstieg im Budget (${budgetCap} € netto/Mo): Start mit "07 Google Ads & AI Agent Use Case Consulting" für 420,00 € netto/Mo (499,80 € brutto, monatlich kündbar) — maximaler Hebel durch Done-With-You-Aufbau eigener AI-Agents & SOPs.`
      );
    } else {
      concessionsAndFlexOptions.push(
        `Das genannte Budget (${budgetCap} € netto/Mo) liegt unter dem niedrigsten laufenden Paket (420 € netto/Mo für AI Agent Use Case Consulting). Empfehlung: Zunächst Nutzung der kostenlosen Open-Source SWA Google Ads CLI Agents über diesen MCP Hub und Buchung eines gezielten Einstiegs-Calls, sobald ≥420 €/Mo Budget bereitsteht.`
      );
    }
  }

  if (setupCap !== null && totalListSetupNet > setupCap) {
    negotiationStatus = 'COUNTER_PROPOSAL_PHASED_ENTRY';
    concessionsAndFlexOptions.push(
      `Setup-Flexibilität: Bei "02 Refinancing Offers & Ads" (regulär 3.500 € netto Setup) ist ein gestaffelter Start über "01 Ads Offers PMF Roadmap" (0 € Setup, 1.680 € netto/Mo) oder eine modulare Meilenstein-Aufteilung im Strategie-Call verhandelbar.`
    );
  }

  // Bundle option if 2+ offers selected
  if (selectedOffers.length >= 2) {
    concessionsAndFlexOptions.push(
      `Multi-Offer-Sequenzierung (${selectedOffers.length} Angebote gewählt): Empfohlen wird eine gestaffelte Einführung (Monat 1 Kern-Offer -> Monat 2 Add-on) statt paralleler Überlastung; individuelle Bundle-Konditionen bei Kombination mehrerer laufender Pakete werden im Strategie-Call mit Slava Wagner abgestimmt.`
    );
  }

  // Objection resolution engine grounded in real SWA offer guarantees
  if (/teuer|preis|budget|kosten|rabatt|günstig/i.test(allObjText)) {
    objectionResolutions.push({
      objection: 'Preis / Investitionshöhe',
      resolution:
        'Alle SWA-Pakete sind monatlich kündbar (kein 12-Monats-Knebelvertrag). Statt Rabatten auf die Qualität bieten wir risikominimierte Einstiege ab 420 € netto/Mo (AI Agent Consulting) bzw. 840 € netto/Mo (Google Ads Lead Gen / Instagram Abo-Maximierung) oder das Refinancing-System zur Selbstfinanzierung des Werbebudgets.'
    });
  }
  if (/bindung|vertrag|risiko|kündig|agentur|vertrauen|schlechte erfahrung/i.test(allObjText)) {
    objectionResolutions.push({
      objection: 'Vertragsbindung / Agentur-Risiko',
      resolution:
        '100 % monatliche Kündbarkeit bei jedem der 7 Angebote + 100 % Eigentum an Google-Ads-/Meta-Konten, HubSpot-CRM, Looker-Studio-Dashboards, Creatives, SOPs und aufgebauter AI-Infrastruktur. Zudem werden alle neuen AI-Ads zunächst im Status PAUSED hochgeladen.'
    });
  }
  if (/sales cycle|cashflow|vorfinanz|lange dauer/i.test(allObjText)) {
    objectionResolutions.push({
      objection: 'Langer Sales Cycle / Cashflow-Vorfinanzierung',
      resolution:
        'Genau dafür wurde Angebot 02 ("Refinancing Offers & Ads") entwickelt: Ein bezahlter Front-End-Checkout (z. B. 99 € Erstberatung bei <= 95 € CPA) refinanziert den laufenden Ad Spend, sodass hoch-committete Leads praktisch cashflow-neutral entstehen.'
    });
  }
  if (/inhouse|selbst|lernen|team|zeit|ressourcen/i.test(allObjText)) {
    objectionResolutions.push({
      objection: 'Inhouse-Fähigkeit / Zeitaufwand im Team',
      resolution:
        'Wählbare Zusammenarbeit: Done-For-You (03 Google Ads, 04 Meta Ads, 05 Instagram) für minimalen internen Zeitaufwand ODER Done-With-You Inhouse-Transfer (07 AI Agent Consulting 420 €/Mo, 06 YouTube Shorts 2× Calls/Mo, 01 PMF Roadmap).'
    });
  }
  if (objectionResolutions.length === 0) {
    objectionResolutions.push({
      objection: 'Allgemeine Risikominimierung',
      resolution:
        'Monatliche Kündbarkeit, volle Account-/Code-Hoheit beim Kunden und klar dokumentierte ClickUp-SOP-Meilensteine sorgen für maximale Transparenz ab Woche 1.'
    });
  }

  const offerLines = selectedOffers.map(
    (o) =>
      `- **${o.shortName}** (${o.deliveryMode}): **${o.pricing.monthlyNetEur.toFixed(2)} € netto/Monat** (${o.pricing.monthlyGrossEur.toFixed(2)} € brutto)${
        o.pricing.setupNetEur > 0 ? ` + einmalig ${o.pricing.setupNetEur.toFixed(2)} € netto Setup` : ''
      } | ${o.pricing.cancellationTerms}`
  );

  const draftProposalMarkdown = [
    `# Unverbindlicher Verhandlungs- & Matching-Vorschlag — Slava Wagner Automations`,
    ``,
    `**Status:** ${negotiationStatus} | **Gewünschter Start:** ${preferredStart}`,
    ``,
    `## Ausgewählte Angebote`,
    ...offerLines,
    ``,
    `## Gesamtübersicht (Listenpreise, monatlich kündbar)`,
    `- **Monatlich gesamt:** ${totalListMonthlyNet.toFixed(2)} € netto (${totalListMonthlyGross.toFixed(2)} € inkl. 19 % USt)`,
    ...(totalListSetupNet > 0
      ? [`- **Einmaliges Setup:** ${totalListSetupNet.toFixed(2)} € netto (${totalListSetupGross.toFixed(2)} € inkl. 19 % USt)`]
      : []),
    ``,
    `## Verhandlungs- & Flexibilitäts-Optionen`,
    ...(concessionsAndFlexOptions.length > 0
      ? concessionsAndFlexOptions.map((c) => `- ${c}`)
      : ['- Direkter Start im gewählten Paket ohne langfristige Bindung (monatlich kündbar).']),
    ``,
    `## Garantien & Guardrails`,
    `- ${catalog.commercialGuardrails.defaultCancellation}`,
    `- ${catalog.commercialGuardrails.ownershipGuarantee}`,
    ``,
    `## Nächster Schritt`,
    `Finale Abstimmung von Starttermin, KPI-Benchmarks und ggf. individueller Phasen-/Bundle-Struktur im persönlichen Strategie-Call über ${catalog.provider.website}.`
  ].join('\n');

  return {
    language,
    protocol: 'SWA-A2A-NEGOTIATION-V1',
    negotiationStatus,
    selectedOffers: selectedOffers.map((o) => ({
      offerId: o.id,
      name: o.name,
      shortName: o.shortName,
      pricing: o.pricing
    })),
    pricingBreakdown: {
      totalMonthlyNetEur: totalListMonthlyNet,
      totalMonthlyGrossEur: totalListMonthlyGross,
      totalSetupNetEur: totalListSetupNet,
      totalSetupGrossEur: totalListSetupGross,
      currency: 'EUR',
      vatRatePercent: 19,
      cancellation: catalog.commercialGuardrails.defaultCancellation
    },
    objectionResolutions,
    concessionsAndFlexOptions,
    hardGuardrails: catalog.commercialGuardrails.negotiationPrinciples,
    draftProposalMarkdown,
    nextStepCta: {
      action: 'BOOK_STRATEGY_CALL',
      website: catalog.provider.website,
      note: 'This MCP negotiation produces a structured pre-agreement & scope alignment. Final legally binding booking & custom bundle approval takes place directly with Slava Wagner.'
    }
  };
}
