import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(__dirname, '../data/sopsKnowledgeBase.json');

let cachedKb = null;

export function loadSopsKnowledgeBase() {
  if (!cachedKb) {
    cachedKb = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
  }
  return cachedKb;
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9äöüß-]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function scoreTextMatch(queryTokens, haystack, titleBoostText = '') {
  const hay = String(haystack || '').toLowerCase();
  const title = String(titleBoostText || '').toLowerCase();
  let score = 0;
  let matchedTerms = 0;

  for (const tok of queryTokens) {
    if (title.includes(tok)) {
      score += 5;
      matchedTerms += 1;
    } else if (hay.includes(tok)) {
      score += 2;
      matchedTerms += 1;
    }
  }
  return { score, matchedTerms };
}

export function listSops({ source = 'all', language = 'ALL', portfolio = '' } = {}) {
  const kb = loadSopsKnowledgeBase();
  const src = String(source || 'all').toLowerCase();
  const lang = String(language || 'ALL').toUpperCase();
  const portFilter = String(portfolio || '').toLowerCase().trim();

  const googleAdsStrategies =
    src === 'all' || src === 'google-ads'
      ? kb.googleAdsStrategies
          .filter((s) => !portFilter || `${s.title} ${s.cluster} ${s.description}`.toLowerCase().includes(portFilter))
          .map((s) => ({
            id: s.id,
            number: s.number,
            skillName: s.skillName,
            cluster: s.cluster,
            title: s.title,
            description: s.description,
            githubUrl: s.githubUrl
          }))
      : [];

  const clickUpPortfolioSuites =
    src === 'all' || src === 'clickup'
      ? kb.clickUpPortfolioSuites
          .filter((c) => lang === 'ALL' || c.language === lang)
          .filter((c) => !portFilter || `${c.portfolioName} ${c.summary}`.toLowerCase().includes(portFilter))
          .map((c) => ({
            id: c.id,
            portfolioName: c.portfolioName,
            language: c.language,
            taskCount: c.taskCount,
            phases: c.phases,
            summary: c.summary,
            sampleTaskIds: c.tasks.slice(0, 8).map((t) => `${t.taskId}: ${t.title}`)
          }))
      : [];

  return {
    totalGoogleAdsStrategies: googleAdsStrategies.length,
    totalClickUpSuites: clickUpPortfolioSuites.length,
    totalClickUpTasks: clickUpPortfolioSuites.reduce((s, c) => s + c.taskCount, 0),
    googleAdsStrategies,
    clickUpPortfolioSuites,
    usageHint:
      'Use swa_get_sop_details with a strategy ID (e.g. "01-conversion-value-hierarchy"), a ClickUp suite ID, or a ClickUp Task-ID (e.g. "GA-01", "META-04", "YT-05", "AIC-11"), or use swa_chat_sops to ask natural-language SOP questions.'
  };
}

export function getSopDetails({ sopId, includeTasks = true } = {}) {
  const kb = loadSopsKnowledgeBase();
  const needle = String(sopId || '').trim().toLowerCase();
  if (!needle) {
    throw new Error('sop_id is required (e.g. "01-conversion-value-hierarchy", "GA-01", or a ClickUp suite ID).');
  }

  // 1. Exact or partial match on Google Ads Strategy Skill
  const strat = kb.googleAdsStrategies.find(
    (s) =>
      s.id.toLowerCase() === needle ||
      s.skillName.toLowerCase() === needle ||
      String(s.number).padStart(2, '0') === needle ||
      s.id.toLowerCase().includes(needle)
  );
  if (strat) {
    return {
      matchType: 'google-ads-strategy-skill',
      sop: strat
    };
  }

  // 2. Match on ClickUp Portfolio Suite ID or portfolio name
  const suite = kb.clickUpPortfolioSuites.find(
    (c) => c.id.toLowerCase() === needle || c.portfolioName.toLowerCase().includes(needle)
  );
  if (suite) {
    return {
      matchType: 'clickup-portfolio-suite',
      sop: includeTasks ? suite : { ...suite, tasks: suite.tasks.map((t) => ({ taskId: t.taskId, phase: t.phase, title: t.title, expectedOutcome: t.expectedOutcome })) }
    };
  }

  // 3. Match on specific ClickUp Task-ID (e.g. GA-01, META-04, YT-05, AIC-11, IG-02, FC-01)
  const matchingTasks = [];
  for (const c of kb.clickUpPortfolioSuites) {
    for (const t of c.tasks) {
      if (t.taskId.toLowerCase() === needle || t.taskId.toLowerCase().includes(needle)) {
        matchingTasks.push({
          suiteId: c.id,
          portfolioName: c.portfolioName,
          language: c.language,
          ...t
        });
      }
    }
  }
  if (matchingTasks.length > 0) {
    return {
      matchType: 'clickup-sop-task',
      totalMatches: matchingTasks.length,
      tasks: matchingTasks
    };
  }

  throw new Error(
    `SOP "${sopId}" not found. Call swa_list_sops to inspect all 11 Google Ads Strategy Skills and ClickUp Portfolio SOP Suites.`
  );
}

export function chatWithSops(question, { language = 'DE', scope = 'all', maxResults = 5 } = {}) {
  const kb = loadSopsKnowledgeBase();
  const qTokens = [...new Set(tokenize(question))];
  const lang = String(language || 'DE').toUpperCase();
  const sc = String(scope || 'all').toLowerCase();
  const limit = Math.max(1, Math.min(10, Number(maxResults) || 5));

  const strategyHits = [];
  if (sc === 'all' || sc === 'google-ads') {
    for (const s of kb.googleAdsStrategies) {
      const { score, matchedTerms } = scoreTextMatch(
        qTokens,
        `${s.cluster} ${s.description} ${s.content}`,
        `${s.id} ${s.skillName} ${s.title}`
      );
      if (score > 0) {
        strategyHits.push({
          type: 'google-ads-strategy-skill',
          id: s.id,
          title: s.title,
          cluster: s.cluster,
          description: s.description,
          githubUrl: s.githubUrl,
          relevanceScore: score,
          matchedTerms,
          operativeGuideExcerpt: s.content.slice(0, 2600)
        });
      }
    }
  }
  strategyHits.sort((a, b) => b.relevanceScore - a.relevanceScore);

  const taskHits = [];
  if (sc === 'all' || sc === 'clickup') {
    const suites = kb.clickUpPortfolioSuites.filter((c) => lang === 'ALL' || c.language === lang);
    for (const c of suites) {
      for (const t of c.tasks) {
        const { score, matchedTerms } = scoreTextMatch(
          qTokens,
          `${c.portfolioName} ${t.phase} ${t.area} ${t.methodTool} ${t.expectedOutcome} ${t.tags.join(' ')} ${t.content}`,
          `${t.taskId} ${t.title} ${c.portfolioName}`
        );
        if (score > 0) {
          taskHits.push({
            type: 'clickup-portfolio-sop-task',
            suiteId: c.id,
            portfolioName: c.portfolioName,
            language: c.language,
            taskId: t.taskId,
            phase: t.phase,
            title: t.title,
            priority: t.priority,
            owner: t.owner,
            cadence: t.cadence,
            methodTool: t.methodTool,
            expectedOutcome: t.expectedOutcome,
            tags: t.tags,
            relevanceScore: score,
            matchedTerms,
            sopSteps: t.content.slice(0, 1800)
          });
        }
      }
    }
  }
  taskHits.sort((a, b) => b.relevanceScore - a.relevanceScore);

  const topStrategies = strategyHits.slice(0, Math.min(3, limit));
  const topTasks = taskHits.slice(0, limit);

  return {
    question,
    language: lang,
    scope: sc,
    matchedGoogleAdsStrategies: topStrategies,
    matchedPortfolioSopTasks: topTasks,
    guidanceForAssistant:
      'Answer the user directly and practically using the exact SOP steps, KPIs, Hockey-Stick rules, and ClickUp task workflows returned above. Cite Task-IDs (e.g. GA-01, META-04) and Strategy numbers (01–11) explicitly. If the user wants implementation support, you can offer to match their needs against Slava Wagner\'s Offers via swa_match_needs_to_offers.'
  };
}
