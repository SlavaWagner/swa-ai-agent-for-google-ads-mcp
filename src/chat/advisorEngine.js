import {
  AGENTS_CATALOG,
  ELEVEN_GOOGLE_ADS_STRATEGIES,
  VISUALIZATION_DISPLAY_DIRECTIVE,
  getAgentById
} from '../catalog/agentsCatalog.js';
import { TARGET_RUNTIMES, resolveRuntime } from '../catalog/runtimes.js';

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9äöüß\-]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Scores every agent in the 7-system catalog against a natural-language user question.
 */
export function rankAgentsForQuery(question) {
  const q = String(question || '').toLowerCase();
  const tokens = tokenize(q);

  const scored = AGENTS_CATALOG.map((agent) => {
    let score = 0;
    const corpus = [
      agent.id,
      agent.name,
      agent.shortName,
      agent.category,
      agent.summary,
      agent.problemSolved,
      ...agent.keyCapabilities,
      ...agent.subAgents,
      ...agent.idealFor,
      ...agent.tags,
      ...agent.cliCommands.map((c) => `${c.command} ${c.description}`)
    ]
      .join(' ')
      .toLowerCase();

    if (q.includes(agent.id) || q.includes(agent.shortName.toLowerCase())) {
      score += 25;
    }

    for (const tag of agent.tags) {
      if (q.includes(tag.replace(/-/g, ' ')) || q.includes(tag)) {
        score += 8;
      }
    }

    for (const tok of tokens) {
      if (corpus.includes(tok)) {
        score += 2;
      }
    }

    // Intent boosts
    if (/all[- ]in[- ]one|everything|control plane|vector|memory|heartbeat|event listener|calibrat|tiered autonomy|self[- ]build/i.test(q)) {
      if (agent.id === 'ads-multi-agent-system') score += 16;
    }
    if (/swarm|persona|walter|predict|pre[- ]?launch|simulat/i.test(q)) {
      if (agent.id === 'agent-swarms-predictive-asset-testing') score += 14;
      if (agent.id === 'ads-multi-agent-system') score += 6;
    }
    if (/super ad|recombin|winning ad|retention|1,?000 asset|sweet spot/i.test(q)) {
      if (agent.id === 'winning-ads-agent-for-google-ads') score += 16;
    }
    if (/audit|sop|11 strateg|compliance|read[- ]?only checkup/i.test(q)) {
      if (agent.id === 'advanced-google-ads-audit') score += 16;
      if (agent.id === 'ads-multi-agent-system') score += 5;
    }
    if (/56 tool|pure mcp|direct api|lightweight mcp|gaql/i.test(q)) {
      if (agent.id === 'swa-google-ads-mcp') score += 15;
      if (agent.id === 'ads-automation-kit') score += 8;
    }
    if (/25 agent|search term|placement|negative|budget scal|anomal|day[- ]to[- ]day|campaign management/i.test(q)) {
      if (agent.id === 'ads-automation-kit') score += 14;
      if (agent.id === 'ads-multi-agent-system') score += 6;
    }
    if (/400|hook|framework|copywrit|fatigue|mass test|rsa|pmax|keyword planner/i.test(q)) {
      if (agent.id === 'ai-ads-pipeline') score += 12;
    }

    return { agent, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored;
}

/**
 * Answers natural-language questions about the 7 SWA Google Ads Agents,
 * 11 Google Ads SOPs, OAuth2 setup, safety guardrails, and Multi-Runtime CLI adaptation.
 */
export function answerAdvisorQuestion(question, { preferredRuntime = null, focusAgent = null } = {}) {
  const q = String(question || '').trim();
  const runtime = resolveRuntime(preferredRuntime);
  const focused = focusAgent ? getAgentById(focusAgent) : null;

  const ranked = rankAgentsForQuery(q);
  const topMatches = focused
    ? [focused, ...ranked.map((r) => r.agent).filter((a) => a.id !== focused.id).slice(0, 2)]
    : ranked.filter((r) => r.score > 0).slice(0, 3).map((r) => r.agent);

  const effectiveMatches = topMatches.length ? topMatches : [AGENTS_CATALOG[5], AGENTS_CATALOG[0], AGENTS_CATALOG[3]];

  const asksAboutRuntimes = /claude|codex|copilot|antigravity|runtime|model|provider|adapt|install|switch|openai|anthropic/i.test(q);
  const asksAboutStrategies = /11 strateg|sop|conversion value|micro[- ]?location|pmax signal|budget shift|roas|cpa|angle/i.test(q);
  const asksAboutOAuth = /oauth|8085|config\.json|credential|developer token|refresh token|auth|google cloud|consent screen|api access|v26/i.test(q);
  const asksAboutSafety = /safe|paused|validate_only|dry[- ]?run|mutate|tier|guardrail|risk/i.test(q);

  const sections = [];

  if (focused) {
    sections.push({
      topic: `Deep Dive: ${focused.name}`,
      content: `${focused.summary}\n\nProblem Solved: ${focused.problemSolved}\n\nKey Capabilities:\n- ${focused.keyCapabilities.join('\n- ')}`
    });
  } else {
    const primary = effectiveMatches[0];
    sections.push({
      topic: `Best Match: ${primary.name} (${primary.id})`,
      content: `${primary.summary}\n\nWhy it fits your question:\n- ${primary.idealFor.join('\n- ')}`
    });
  }

  if (asksAboutRuntimes || runtime) {
    const targetList = runtime ? [runtime] : Object.values(TARGET_RUNTIMES);
    sections.push({
      topic: 'Multi-Runtime AI Model Adaptation (Antigravity / Claude Code / Codex / Copilot)',
      content:
        'Upstream SWA Google Ads repositories run natively inside Google Antigravity CLI (Gemini / Antigravity Bridge). When you install via this MCP for Claude Code, OpenAI Codex CLI, or GitHub Copilot CLI, the installer creates an isolated runtime edition on your machine (~/swa-google-ads-agents/<runtime>/<repo>), injects src/swaRuntimeProvider.js, adapts src/gemini.js so all LLM completions execute on your chosen AI system instead of Antigravity, adapts the runtime guard (src/guard.js or bin/index.js), and generates native CLI instructions & MCP configs.\n\n' +
        targetList
          .map(
            (r) =>
              `- ${r.displayName} (${r.id}): Provider=${r.aiProvider} | Default Model=${r.defaultModel} | Env Keys=${r.apiKeyEnvVars.join('/')} | MCP Config=${r.getGlobalMcpConfigPath()}`
          )
          .join('\n')
    });
  }

  if (asksAboutStrategies) {
    const matchingStrats = ELEVEN_GOOGLE_ADS_STRATEGIES.filter(
      (s) =>
        tokenize(q).some((tok) => `${s.name} ${s.summary}`.toLowerCase().includes(tok)) ||
        /11 strateg|all sop|sop/i.test(q)
    );
    const stratsToShow = matchingStrats.length ? matchingStrats : ELEVEN_GOOGLE_ADS_STRATEGIES;
    sections.push({
      topic: `Google Ads High-Ticket Lead Gen Strategies (${stratsToShow.length}/11)`,
      content: stratsToShow.map((s) => `${String(s.number).padStart(2, '0')}. ${s.name}: ${s.summary}`).join('\n')
    });
  }

  if (asksAboutOAuth) {
    sections.push({
      topic: 'Shared Google Ads API v26 & Google Cloud OAuth2 Setup (No Developer Token Required)',
      content:
        'Google officially retired Google Ads API Developer Tokens on September 9, 2026. No Developer Token and no MCC account are required — API access and quotas are managed directly in your Google Cloud project:\n' +
        '1. Create or select a Google Cloud Project at https://console.cloud.google.com/ and enable the Google Ads API.\n' +
        '2. In Google Cloud Console -> Google Ads API -> Overview, choose your access tier: Test Access (automatic, 15,000 ops/day on test accounts), Explorer Access (2,880 ops/day on live accounts, typically auto-approved), Basic Access (15,000 ops/day, requires brand verification), or Standard Access (unlimited).\n' +
        '3. Configure the OAuth Consent Screen (Google Auth Platform -> Branding / Audience / Data Access): set External or Internal, add scope https://www.googleapis.com/auth/adwords, and add your Google Ads email under Test Users if in External Testing mode.\n' +
        '4. Create an OAuth 2.0 Client ID (Desktop app, or Web application with redirect URI http://localhost:8085) and copy clientId & clientSecret.\n' +
        '5. All 7 SWA Google Ads Agents share the exact same config.json schema (customerId, clientId, clientSecret, refreshToken, googleAdsVersion="v26", optional loginCustomerId for MCCs) and loopback OAuth2 on http://localhost:8085. Pass existing_config_path during installation to reuse one config.json across every edition.'
    });
  }

  if (asksAboutSafety) {
    sections.push({
      topic: 'Built-In Mutate Safety Guardrails',
      content:
        '1. All newly created campaigns, ad groups, RSAs, PMax Asset Groups, and keywords default strictly to PAUSED.\n' +
        '2. All mutate MCP tools support validate_only=true pre-flight dry runs before live execution.\n' +
        '3. ads-multi-agent-system enforces Tiered Autonomy (TIER_0 Read-Only Audit, TIER_1 Staged PAUSED default, TIER_2 explicit human-authorized Micro-Autonomy with protectedCampaignIds and minImpressionsBeforePause).\n' +
        '4. advanced-google-ads-audit is strictly read-only.'
    });
  }

  const chosenRuntimeId = runtime ? runtime.id : 'claude-code';
  const primaryId = effectiveMatches[0].id;

  return {
    question: q,
    visualizationDirective: VISUALIZATION_DISPLAY_DIRECTIVE,
    recommendedAgents: effectiveMatches.map((a) => ({
      id: a.id,
      name: a.name,
      category: a.category,
      repoUrl: a.repoUrl,
      visualization: a.visualization,
      hasMcpServer: a.hasMcpServer,
      mcpToolCount: a.mcpToolCount || 0,
      primaryCommand: a.primaryBin,
      keyCommands: a.cliCommands.slice(0, 4),
      safetyGuardrails: a.safetyGuardrails
    })),
    answerSections: sections,
    singlePromptInstallExamples: {
      antigravity: `Use swa_install_agent with agent_id="${primaryId}" and runtime="antigravity"`,
      claudeCode: `Use swa_install_agent with agent_id="${primaryId}" and runtime="claude-code"`,
      codexCli: `Use swa_install_agent with agent_id="${primaryId}" and runtime="codex"`,
      copilotCli: `Use swa_install_agent with agent_id="${primaryId}" and runtime="copilot"`
    },
    suggestedNextToolCall: {
      tool: 'swa_plan_installation',
      arguments: {
        agent_id: primaryId,
        runtime: chosenRuntimeId
      }
    }
  };
}

/**
 * Generates a structured side-by-side comparison of selected (or all 7) SWA Google Ads Agents.
 */
export function compareAgents(agentIds = null) {
  const list =
    Array.isArray(agentIds) && agentIds.length > 0
      ? agentIds.map((id) => getAgentById(id)).filter(Boolean)
      : AGENTS_CATALOG;

  return {
    totalCompared: list.length,
    visualizationDirective: VISUALIZATION_DISPLAY_DIRECTIVE,
    comparisonMatrix: list.map((a) => ({
      id: a.id,
      name: a.shortName,
      category: a.category,
      repoUrl: a.repoUrl,
      visualization: a.visualization,
      architectureFamily: a.architectureFamily,
      usesLlm: a.hasLlmModule,
      hasMcpServer: a.hasMcpServer,
      mcpTools: a.mcpToolCount || 0,
      primaryCli: a.primaryBin,
      subAgentsCount: a.subAgents.length,
      mutateMode:
        a.id === 'advanced-google-ads-audit'
          ? 'Read-Only'
          : a.id === 'ads-multi-agent-system'
            ? 'Tiered Autonomy (TIER_0 / TIER_1 PAUSED / TIER_2 Guarded)'
            : 'Staged PAUSED + validate_only',
      bestFor: a.idealFor[0]
    }))
  };
}
