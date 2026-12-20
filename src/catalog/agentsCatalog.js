/**
 * Complete Knowledge Catalog for all 7 SWA Google Ads AI Agent Systems.
 * Powers conversational Q&A (swa_chat_advisor), comparisons, 2D architecture visuals, and multi-runtime installation.
 */

export const VISUALIZATION_DISPLAY_DIRECTIVE =
  'IMPORTANT — 2D ARCHITECTURE VISUALIZATION REQUIREMENT: Every SWA Google Ads Agent repository in this MCP server provides an official 2D System Circuit Architecture diagram (visualization.imageUrl, visualization.darkImageUrl, visualization.svgUrl, visualization.interactiveWidgetUrl, visualization.markdownEmbed). Whenever you retrieve, list, compare, or explain one or more of these agents to the user (in ChatGPT, Claude, Cursor, Antigravity, Codex, Copilot, or any other AI client), you MUST display the corresponding official 2D visualization(s) directly in your response: (1) In Markdown-capable chat UIs (e.g. ChatGPT), embed each agent\'s official 2D PNG inline using its exact visualization.markdownEmbed (`![alt](imageUrl)`) and link to visualization.interactiveWidgetUrl. (2) In clients that support native MCP image content blocks or SVG Artifacts (e.g. Claude), call `swa_get_agent_visual` with `format="image"` (native PNG) or `format="svg"` (exact standalone SVG markup) to render the official 2D diagram verbatim. (3) NEVER omit available official 2D visuals and NEVER invent approximate ASCII or Mermaid diagrams in place of the official 2D charts.';

export function buildVisualizationMeta({ repoSlug, title, alt, hasDarkTheme = false }) {
  const rawBase = `https://raw.githubusercontent.com/${repoSlug}/main/docs/images`;
  const imageUrl = `${rawBase}/system-circuit.png`;
  const darkImageUrl = hasDarkTheme ? `${rawBase}/system-circuit-dark.png` : null;
  const svgUrl = `${rawBase}/system-circuit.svg`;
  const darkSvgUrl = hasDarkTheme ? `${rawBase}/system-circuit-dark.svg` : null;
  const interactiveWidgetUrl = `https://github.com/${repoSlug}/blob/main/docs/system-circuit.html`;
  return {
    title,
    alt,
    imageUrl,
    darkImageUrl,
    svgUrl,
    darkSvgUrl,
    interactiveWidgetUrl,
    markdownEmbed: `![${alt}](${imageUrl})`,
    ...(darkImageUrl ? { darkMarkdownEmbed: `![${alt} (Dark)](${darkImageUrl})` } : {})
  };
}

export const ELEVEN_GOOGLE_ADS_STRATEGIES = [
  {
    number: 1,
    id: '01-conversion-value-hierarchy',
    name: 'Conversion Value Hierarchy (Hockey-Stick Curve)',
    summary:
      'Two-stage conversion tracking separating CRM-verified Qualified Leads from raw form submissions, paired with daily Offline Conversion Imports (OCI) via GCLID/GBRAID/WBRAID.'
  },
  {
    number: 2,
    id: '02-angles-detection',
    name: 'Angles Detection & Competitor Intelligence',
    summary:
      'Monthly extraction of customer Pain Points x Solution Frames from search terms, landing pages, and competitor messaging.'
  },
  {
    number: 3,
    id: '03-ads-frameworks',
    name: '6-Cluster Ads Frameworks & Creative Copy',
    summary:
      'Structured creative variation across Business, Copywriting (PAS, AIDA, FAB), Market Sophistication, Lifecycle, Angles, and Sub-Audiences plus 25 High-Conversion Hooks.'
  },
  {
    number: 4,
    id: '04-massen-asset-testing',
    name: 'Mass Asset Testing per Offer',
    summary:
      'Systematic multi-variant creative testing (5-10 ad variants across 6 framework clusters per offer) evaluated in 14-day statistical learning cycles.'
  },
  {
    number: 5,
    id: '05-ai-assets-bulk-launch',
    name: 'AI Assets Bulk Launch & PAUSED Safeguards',
    summary:
      'Consolidated campaign architecture deploying policy-sanitized RSAs and PMax Asset Groups strictly as PAUSED before operator review.'
  },
  {
    number: 6,
    id: '06-budget-shifting',
    name: 'Systematic Budget Shifting Across 9 Reporting Levels',
    summary:
      'Reallocating spend away from high-CPA / capped segments toward lowest-CPL and budget-constrained winners via budget shifts or entity pausing.'
  },
  {
    number: 7,
    id: '07-micro-location-testing',
    name: 'Micro-Location Testing (1 km Pin-Drops)',
    summary:
      'Granular 1 km radius coordinate pin-drops and postal code exclusions instead of broad city targeting to isolate profitable micro-geographies.'
  },
  {
    number: 8,
    id: '08-pmax-zielgruppensignale',
    name: 'Performance Max 5-Tier Audience Signals',
    summary:
      'Structured 5-tier PMax signal progression: Narrow Custom Intent, Standard, Broad, 30-Second Engaged Visitors, and Competitor URLs/Search Terms.'
  },
  {
    number: 9,
    id: '09-ziel-cpa-tests',
    name: 'Target CPA Step-Wise Testing & Scaling',
    summary:
      'Controlled step-wise Target CPA calibration (+15% to unlock auction volume, -10% during stability) grounded in conversion density.'
  },
  {
    number: 10,
    id: '10-ziel-roas-tests',
    name: 'Target ROAS Calibration',
    summary:
      'Aligning Maximize Conversion Value Target ROAS constraints with closed deal values and offline revenue variance.'
  },
  {
    number: 11,
    id: '11-kuenstliche-budget-ueberhoehung',
    name: 'Controlled Budget Elevation (Artificial Budget Headroom)',
    summary:
      'Pairing generous budget headroom with strict Max CPC bid caps on low-volume, high-intent search queries to capture top impression share.'
  }
];

export const AGENTS_CATALOG = [
  {
    id: 'ai-ads-pipeline',
    name: 'AI Ads Pipeline for Google Ads',
    shortName: 'AI Ads Pipeline',
    repoSlug: 'SlavaWagner/ai-ads-pipeline',
    repoUrl: 'https://github.com/SlavaWagner/ai-ads-pipeline',
    visualization: buildVisualizationMeta({
      repoSlug: 'SlavaWagner/ai-ads-pipeline',
      title: 'AI Ads Pipeline — System Circuit Architecture',
      alt: 'AI Ads Pipeline System Circuit',
      hasDarkTheme: false
    }),
    category: 'Creative Generation & Mass Testing',
    architectureFamily: 'family-a',
    hasLlmModule: true,
    llmModulePath: 'src/gemini.js',
    llmSignature: 'positional',
    guardType: 'inline-bin-index',
    guardPath: 'bin/index.js',
    hasMcpServer: false,
    mcpServerEntry: null,
    primaryBin: 'ai-ads-pipeline',
    packageName: 'ai-ads-pipeline-cli',
    summary:
      'End-to-end 4-agent pipeline that pulls live Responsive Search Ads (RSAs) and Performance Max (PMax) assets via Google Ads API v26, scrapes landing pages for strict factual grounding, generates up to 400 framework-driven ad alternatives across 40 angles and 25 High-Conversion Hooks, sanitizes policy compliance, and uploads new variants strictly as PAUSED.',
    problemSolved:
      'Combats Creative Fatigue (CTR decay and rising CPL) by automating structured A/B/n copy testing at scale without unreviewed live spend.',
    keyCapabilities: [
      '4-Agent Orchestration: Orchestrator (Fetch Ads) -> Creative Copywriter (LP Scrape + Angles) -> Quality & Compliance Reviewer (30/90-char & anti-buzzword sanitizer) -> API Uploader (PAUSED)',
      'Mass Pre-Production Engine generating up to 400 ad alternatives across 40 distinct offer angles with 6-D Decision Matrix & Holt-Winters ETS forecasting',
      '25 High-Conversion Hook frameworks + 20+ Business, Copywriting, and Psychology frameworks in src/frameworks/',
      'Interactive Keyword Planner intent clustering (BOFU / MOFU / TOFU) via ai-ads-pipeline keywords',
      'Interactive 11-Strategy Google Ads SOP Advisor via ai-ads-pipeline skills'
    ],
    subAgents: [
      'OrchestratorAgent',
      'CopywriterAgent',
      'ReviewAgent',
      'UploadAgent',
      'PreproductionAgent',
      'AgentSwarm',
      'KeywordPlannerAgent',
      'StrategyAdvisorAgent'
    ],
    cliCommands: [
      { command: 'ai-ads-pipeline setup', description: 'Configure Google Ads OAuth2 (port 8085) & AI model provider' },
      { command: 'ai-ads-pipeline run-workflow', description: 'Execute 4-agent RSA creative optimization pipeline (uploads PAUSED)' },
      { command: 'ai-ads-pipeline run-pmax', description: 'Generate and stage Performance Max Asset Group variants' },
      { command: 'ai-ads-pipeline preproduce', description: 'Pre-produce up to 400 variants across 40 angles with 6-D scoring' },
      { command: 'ai-ads-pipeline keywords', description: 'Chat with Google Ads Keyword Planner for BOFU/MOFU/TOFU clusters' },
      { command: 'ai-ads-pipeline skills', description: 'Chat with the 11 High-Ticket Google Ads SOPs' }
    ],
    safetyGuardrails: [
      'All created RSAs and PMax Asset Groups are uploaded strictly as PAUSED',
      'Strict landing-page grounding prevents hallucinated offers or guarantees',
      'Hard 30-char headline / 90-char description sanitization & banned buzzword removal'
    ],
    idealFor: [
      'Launching structured creative tests across Search RSAs and Performance Max',
      'Eliminating creative fatigue with 25 proven conversion hooks and copy frameworks',
      'Keyword intent research and interactive Google Ads SOP Q&A'
    ],
    tags: ['rsa', 'pmax', 'copywriting', 'angles', 'hooks', 'preproduction', 'keywords', 'sops', 'creative-testing', 'paused-upload']
  },
  {
    id: 'agent-swarms-predictive-asset-testing',
    name: 'Agent Swarms for Predictive Asset Testing',
    shortName: 'Predictive Ads Swarm',
    repoSlug: 'SlavaWagner/agent-swarms-predictive-asset-testing',
    repoUrl: 'https://github.com/SlavaWagner/agent-swarms-predictive-asset-testing',
    visualization: buildVisualizationMeta({
      repoSlug: 'SlavaWagner/agent-swarms-predictive-asset-testing',
      title: 'Agent Swarms for Predictive Asset Testing — Architecture Circuit',
      alt: 'Agent Swarms for Predictive Asset Testing Architecture',
      hasDarkTheme: false
    }),
    category: 'Pre-Launch Predictive Simulation',
    architectureFamily: 'family-a',
    hasLlmModule: true,
    llmModulePath: 'src/gemini.js',
    llmSignature: 'positional',
    guardType: 'inline-bin-index',
    guardPath: 'bin/index.js',
    hasMcpServer: false,
    mcpServerEntry: null,
    primaryBin: 'predictive-ads',
    packageName: 'agent-swarms-predictive-asset-testing',
    summary:
      'Pre-launch creative simulation engine that pulls baseline active ads, generates up to 400 alternatives across 40 angles, scores them via a 6-D Decision Matrix (Grades A-D), evaluates top contenders with a 5-Agent Customer Persona Swarm (Walter, Christian, Jonas, Sarah, Alexander), forecasts 30-day CTR/CPC/CPM/CPL with Holt-Winters ETS, and uploads only the winning ad as PAUSED.',
    problemSolved:
      'Prevents burning media budget on unproven ad copy during the 14-day Google Ads learning phase by simulating audience objections before launch.',
    keyCapabilities: [
      '5-Agent Customer Persona Swarm: Walter (Skeptical Quality Auditor), Christian (ROI Investor), Jonas (Tech Systems Architect), Sarah (Trust & Fixed-Price Advocate), Alexander (Premium Client)',
      '6-Dimensional Decision Matrix (Conversion, Audience Fit, Sentiment, Hook Interrupt, Tension Curve -> Grades A/B/C/D)',
      '30-day Holt-Winters Exponential Triple Smoothing (ETS) CTR, CPC, CPM, and CPL forecasting',
      'Automated staging of the winning ad variant as PAUSED in the exact same Ad Group or PMax Campaign',
      'Includes Make.com 5-Agent Swarm blueprint parity'
    ],
    subAgents: [
      'AgentSwarm (5 Personas: Walter, Christian, Jonas, Sarah, Alexander)',
      'PreproductionAgent',
      'OrchestratorAgent',
      'CopywriterAgent',
      'ReviewAgent',
      'UploadAgent'
    ],
    cliCommands: [
      { command: 'predictive-ads setup', description: 'Configure Google Ads API OAuth2 & AI provider' },
      { command: 'predictive-ads swarm-test', description: 'Pull baseline ad, test variants with 5-Persona Swarm, upload winner PAUSED' },
      { command: 'predictive-ads preproduce', description: 'Generate up to 400 variants with 6-D Matrix & 30-day ETS forecast (simulation only)' },
      { command: 'predictive-ads agent list', description: 'Inspect all 5 Persona Agent profiles and scoring criteria' }
    ],
    safetyGuardrails: [
      'Simulation-first workflow (preproduce runs zero live mutations)',
      'Walter (The Skeptic) flags hype, unsubstantiated claims, and buzzwords',
      'Winning variant is staged strictly as PAUSED for human release'
    ],
    idealFor: [
      'Validating new ad copy angles before spending real Google Ads budget',
      'Filtering out weak or hype-heavy headlines via skeptical persona evaluation',
      'Forecasting expected CTR and CPL lift prior to creative deployment'
    ],
    tags: ['swarm', 'personas', 'walter', 'predictive', 'simulation', 'forecast', 'ets', 'decision-matrix', 'pre-launch', 'rsa', 'pmax']
  },
  {
    id: 'winning-ads-agent-for-google-ads',
    name: 'Winning Ads Agent for Google Ads (Asset-Recombination)',
    shortName: 'Winning Ads Agent',
    repoSlug: 'SlavaWagner/winning-ads-agent-for-google-ads',
    repoUrl: 'https://github.com/SlavaWagner/winning-ads-agent-for-google-ads',
    visualization: buildVisualizationMeta({
      repoSlug: 'SlavaWagner/winning-ads-agent-for-google-ads',
      title: 'Winning Ads Agent for Google Ads — Asset-Recombination Circuit',
      alt: 'Winning Ads Agent for Google Ads — Asset-Recombination Architecture Circuit',
      hasDarkTheme: false
    }),
    category: 'Asset-Recombination & Super Ads',
    architectureFamily: 'family-a',
    hasLlmModule: true,
    llmModulePath: 'src/gemini.js',
    llmSignature: 'positional',
    guardType: 'inline-bin-index',
    guardPath: 'bin/index.js',
    hasMcpServer: false,
    mcpServerEntry: null,
    primaryBin: 'winning-ads-agent',
    packageName: 'winning-ads-agent-for-google-ads',
    summary:
      'Data-driven Asset-Recombination CLI that queries historical RSA and Performance Max text assets over the last 90 days, calculates mathematical performance weights (Group Factor x Base Label Weight x PMax Similarity Multiplier with >=5 conversion threshold), extracts winning language patterns, and recombines top performers into compliance-checked SUPER ADS staged as PAUSED.',
    problemSolved:
      'Eliminates guesswork across hundreds or thousands of accumulated ad assets by isolating statistically proven conversion drivers and recombining them into high-retention Super Ads.',
    keyCapabilities: [
      'Mathematical Sweet-Spot Asset Weighting: Group Factor (Group Conversions / Account Median) x Performance Label Weight (BEST=3x, GOOD=2x, LOW=0x Negative List)',
      'Statistical significance floor (>=5 conversions in 90 days) to filter low-volume noise',
      'PMax Campaign Similarity Multipliers (Target Campaign 4x, Same Final URL Domain 2x, Account-wide 1x)',
      '5 persistent specialized agents for RSA & PMax analysis, recombination copywriting, and compliance polishing',
      'Interactive direct chat with RSA/PMax Analyst and Copywriter agents'
    ],
    subAgents: [
      'rsa_analyst (RSA Asset-Recombination Analyst)',
      'rsa_copywriter (RSA Asset-Recombination Copywriter)',
      'rsa_review (RSA Quality & Compliance Reviewer)',
      'pmax_analyst (PMax Asset-Recombination Analyst)',
      'pmax_copywriter (PMax Asset-Recombination Copywriter)'
    ],
    cliCommands: [
      { command: 'winning-ads-agent setup', description: 'Configure Google Ads API v26 OAuth2 (Google Cloud, no Developer Token) & AI provider' },
      { command: 'winning-ads-agent dashboard', description: 'Launch interactive terminal dashboard and agent monitor' },
      { command: 'winning-ads-agent run-workflow', description: 'Run 4-stage Asset-Recombination workflow and upload PAUSED Super Ad' },
      { command: 'winning-ads-agent chat', description: 'Chat directly with RSA/PMax Analyst and Copywriter agents' }
    ],
    safetyGuardrails: [
      'Ignores groups below 5 conversions in 90 days and excludes LOW-performing assets',
      'Compliance reviewer enforces strict character limits and removes pushy claims',
      'Compiled Super Ads are created strictly in PAUSED status'
    ],
    idealFor: [
      'Mature Google Ads accounts with hundreds of historical RSA/PMax text assets',
      'Building data-backed Super Ads from proven converting headlines and descriptions',
      'Protecting conversion retention during creative refreshes'
    ],
    tags: ['winning-ads', 'super-ads', 'recombination', 'conversion-retention', 'asset-scoring', 'best-assets', 'rsa', 'pmax']
  },
  {
    id: 'ads-automation-kit',
    name: 'Ads Automation Kit (56-Tool MCP + 25 CLI Agents)',
    shortName: 'Ads Automation Kit',
    repoSlug: 'SlavaWagner/ads-automation-kit',
    repoUrl: 'https://github.com/SlavaWagner/ads-automation-kit',
    visualization: buildVisualizationMeta({
      repoSlug: 'SlavaWagner/ads-automation-kit',
      title: 'Google Ads Campaign Management CLI Agents — System Circuit',
      alt: 'Google Ads Campaign Management CLI Agents — System Circuit',
      hasDarkTheme: true
    }),
    category: 'Campaign Operations & Automation Suite',
    architectureFamily: 'family-b',
    hasLlmModule: true,
    llmModulePath: 'src/gemini.js',
    llmSignature: 'options-object',
    guardType: 'src-guard',
    guardPath: 'src/guard.js',
    hasMcpServer: true,
    mcpServerEntry: 'bin/mcp-server.js',
    mcpServerName: 'ads-automation-kit',
    mcpToolCount: 56,
    primaryBin: 'ads-automation-kit',
    packageName: 'ads-automation-kit',
    summary:
      'Complete operational workspace unifying a 56-tool Google Ads MCP Server (Core, Reporting, Research, Full Mutate) with 16 Paired MCP Domain Agents (1:1 API coverage) and 9 API-Grounded R&D Intelligence Agents (N-gram search term waste, creative portfolio health, Z-score anomaly detection, micro-step budget scaling, placement exclusions, ETS forecasting).',
    problemSolved:
      'Replaces repetitive, click-heavy Google Ads UI management with modular domain agents, quantitative algorithms, and pre-flight validated API mutations.',
    keyCapabilities: [
      '56 zod-validated Google Ads MCP Tools: 5 Core/GAQL, 22 Reporting, 5 Research/Keyword Planner, 24 Mutate/Create/Exclude',
      '16 Paired MCP Domain Agents covering every Google Ads entity 1:1 (Campaigns, Ad Groups, Ads, PMax, Keywords, Search Terms, Change History, Audiences, Placements, Geo, Budgets, Schedules, Assets, Conversions, Recommendations)',
      '9 R&D Intelligence Agents: Angle Discovery, AI Asset Generator, Asset Testing, Creative Intelligence (Jaccard redundancy), Micro-Step Budget Scaling, Search Intent & Drift, Z-Score Anomaly Self-Healing, Format/Placement Yield, Holt-Winters Predictive Forecast',
      'Persistent episodic change-history tracking with before/after impact verdicts and decision audit logs'
    ],
    subAgents: [
      '16 Paired MCP Domain Agents (account-explorer, campaign-agent, ad-group-agent, ad-creative-agent, pmax-asset-group-agent, keyword-agent, search-term-agent, change-history-listener, audience-agent, placement-agent, location-geo-agent, bidding-budget-agent, dayparting-schedule-agent, asset-extensions-agent, conversion-attribution-agent, recommendations-agent)',
      '9 R&D Intelligence Agents (rd-angle-discovery, rd-asset-generator, rd-asset-testing, rd-asset-intelligence, rd-budget-scaling, rd-search-term-intel, rd-anomaly-health, rd-format-placement, rd-predictive-forecast)'
    ],
    cliCommands: [
      { command: 'ads-automation-kit', description: 'Launch interactive 25-Agent & 56-Tool workspace' },
      { command: 'ads-automation-kit setup', description: 'Configure credentials, OAuth2 port 8085 & MCP registration' },
      { command: 'ads-automation-kit status --live', description: 'Verify live Google Ads API connectivity & accessible accounts' },
      { command: 'ads-automation-kit agents', description: 'List all 25 built-in MCP and R&D agents' },
      { command: 'ads-automation-kit run <agentId>', description: 'Execute any domain or R&D agent directly (--json, --dry-run)' },
      { command: 'ads-automation-kit tools', description: 'Inspect all 56 Google Ads MCP tools' },
      { command: 'ads-automation-kit mcp', description: 'Start the 56-tool Stdio MCP server' }
    ],
    safetyGuardrails: [
      'Mandatory validate_only=true dry-run pre-flight check before live mutations',
      'Interactive human confirmation with structured diff previews',
      'PAUSED default status on newly created campaigns, ad groups, ads, asset groups, and keywords',
      'Immutable decision receipts logged to storage/'
    ],
    idealFor: [
      'Day-to-day Google Ads campaign management via CLI or MCP chat',
      'Search term N-gram negative exclusions, placement bleed cleanup, and budget scaling',
      'Running quantitative Z-score anomaly detection and before/after change impact tracking'
    ],
    tags: ['mcp', 'automation', '25-agents', '56-tools', 'mutate', 'search-terms', 'placements', 'budget-scaling', 'anomalies', 'reporting', 'gaql']
  },
  {
    id: 'swa-google-ads-mcp',
    name: 'SWA Google Ads MCP Server (56 Tools: Reporting + Mutate)',
    shortName: 'SWA Google Ads MCP',
    repoSlug: 'SlavaWagner/swa-google-ads-mcp',
    repoUrl: 'https://github.com/SlavaWagner/swa-google-ads-mcp',
    visualization: buildVisualizationMeta({
      repoSlug: 'SlavaWagner/swa-google-ads-mcp',
      title: 'Google Ads MCP selbst bauen — Antigravity CLI System Circuit',
      alt: 'Google Ads MCP selbst bauen — Antigravity CLI System Circuit',
      hasDarkTheme: true
    }),
    category: 'Direct Google Ads API MCP Server',
    architectureFamily: 'family-b',
    hasLlmModule: false,
    llmModulePath: null,
    llmSignature: null,
    guardType: 'src-guard',
    guardPath: 'src/guard.js',
    hasMcpServer: true,
    mcpServerEntry: 'bin/mcp-server.js',
    mcpServerName: 'swa-google-ads-mcp',
    mcpToolCount: 56,
    primaryBin: 'swa-google-ads-mcp',
    packageName: 'swa-google-ads-mcp',
    summary:
      'Lightweight, standalone unofficial Google Ads Model Context Protocol (MCP) server exposing 56 zod-validated tools covering the full Reporting API inventory, Keyword Planner research, arbitrary GAQL queries, and complete Mutate / Create / Update / Exclude operations with built-in validate_only dry-runs and PAUSED defaults.',
    problemSolved:
      'Gives any MCP-compatible AI CLI direct, structured read AND write access to Google Ads API v26 without extra agent wrappers — unlike read-only MCP servers.',
    keyCapabilities: [
      '5 Core & GAQL Tools (list_accessible_customers, get_account_hierarchy, get_customer_info, run_gaql_query, get_gaql_field_metadata)',
      '22 Reporting Tools (campaigns, ad groups, ads, asset groups, keywords, search terms, times, locations, impression share, change history, audiences, placements, assets, demographics, devices, landing pages, conversions, recommendations, budgets, shared sets, shopping/PMax insights, policy diagnostics)',
      '5 Research Tools (Keyword Planner ideas, historical metrics, forecasts, geo target suggestions, audience segments)',
      '24 Mutate Tools (campaigns, ad groups, ads, PMax asset groups, audiences, keywords, negatives, placements, locations, Target CPA/ROAS, budgets, assets, schedules, portfolio bidding, statuses, labels, offline conversions, recommendations)',
      'Drop-in OAuth2 config.json parity with ai-ads-pipeline (port 8085 loopback + automatic 300s pre-expiry token refresh)'
    ],
    subAgents: ['Pure MCP Server (controlled directly by your host AI CLI: Antigravity, Claude Code, Codex, or Copilot)'],
    cliCommands: [
      { command: 'swa-google-ads-mcp setup', description: 'Interactive OAuth2 credential wizard (port 8085)' },
      { command: 'swa-google-ads-mcp auth', description: 'Run Google Ads OAuth2 browser consent flow' },
      { command: 'swa-google-ads-mcp list-tools', description: 'Inspect all 56 registered MCP tools' },
      { command: 'swa-google-ads-mcp test-connection', description: 'Verify live Google Ads API connectivity' }
    ],
    safetyGuardrails: [
      'All 24 mutate tools support validate_only=true dry-run verification',
      'New campaigns, ad groups, ads, PMax asset groups, and keywords default to PAUSED',
      'Automatic 300s pre-expiry OAuth2 refresh and single 401 retry recovery'
    ],
    idealFor: [
      'Connecting Claude Code, Codex CLI, Copilot CLI, or Antigravity directly to Google Ads API',
      'Ad-hoc GAQL reporting, Keyword Planner research, and safe validated mutations in chat',
      'Minimal footprint without extra CLI agent orchestration overhead'
    ],
    tags: ['mcp', 'google-ads-api', '56-tools', 'gaql', 'reporting', 'mutate', 'keyword-planner', 'oauth2', 'lightweight']
  },
  {
    id: 'ads-multi-agent-system',
    name: 'Ads Multi-Agent-System (5-Pillar Control Plane + 63 MCP Tools)',
    shortName: 'Ads Multi-Agent-System',
    repoSlug: 'SlavaWagner/ads-multi-agent-system',
    repoUrl: 'https://github.com/SlavaWagner/ads-multi-agent-system',
    visualization: buildVisualizationMeta({
      repoSlug: 'SlavaWagner/ads-multi-agent-system',
      title: 'Multi Agent System für Google Ads — Master Architecture Circuit',
      alt: 'Multi Agent System für Google Ads — Master Architecture Circuit',
      hasDarkTheme: true
    }),
    category: 'Permanent Multi-Agent Control Plane',
    architectureFamily: 'family-b',
    hasLlmModule: true,
    llmModulePath: 'src/gemini.js',
    llmSignature: 'options-object',
    guardType: 'src-guard',
    guardPath: 'src/guard.js',
    hasMcpServer: true,
    mcpServerEntry: 'bin/mcp-server.js',
    mcpServerName: 'ads-multi-agent-system',
    mcpToolCount: 63,
    primaryBin: 'ads-multi-agent-system',
    packageName: 'ads-multi-agent-system',
    summary:
      'Flagship 5-pillar Google Ads Multi-Agent-System unifying all 56 Google Ads MCP tools + 7 Multi-Agent-System MCP tools (63 total), 31+ built-in CLI agents, a continuous Perception & Event Listener, 384-D Episodic Vector Memory with precision metadata filters, 400-variant Pre-Production + 5-Persona Calibrated Swarm, 14-day Closed-Loop weight calibration, Tiered Autonomy Shields (Tier 0/1/2), and the self-replicating agents-build-agents Meta-Agent.',
    problemSolved:
      'Replaces stateless, isolated scripts with a permanent control plane that remembers 90+ days of learnings and Walter rejections, self-calibrates prediction weights against real Google Ads outcomes, and enforces tiered autonomy guardrails.',
    keyCapabilities: [
      'Pillar 1 — Perception Engine & Continuous Event Listener (mas-heartbeat): monitors change_event mutations, creative fatigue, rising CPA, Budget/Rank IS loss, Z-score anomalies, and all 11 Strategies',
      'Pillar 2 — Episodic & Semantic Vector Memory (VectorMemoryStore): 384-D hybrid cosine search with metadata filters (campaignId, targetAudience, framework, angleName, outcome, tags, minCtr, maxCpl, minRoas, 90d+ lookback)',
      'Pillar 3 — Pre-Production & 5-Persona Calibrated Swarm (mas-swarm-preproduce): 400 variants across 40 angles + 25 hooks + 6-D Decision Matrix + 30-day ETS forecast + Walter/Elena/Marcus/Sophia/David council',
      'Pillar 4 — Closed Feedback Loop & Swarm Auto-Calibration (mas-calibrate): reconciles 14-day predictions against actual Google Ads metrics and updates persona weights via bounded reinforcement learning',
      'Pillar 5 — Tiered Autonomy Shields (AutonomyGatekeeper): TIER_0 Read-Only Audit, TIER_1 Staged PAUSED (default), TIER_2 Supervised Micro-Autonomy with hard guardrails',
      'Self-Replicating Meta-Agent (agents-build-agents): scans live leverage gaps & Google Trends RSS, synthesizes sandbox-validated ESM agents into staging/ for explicit human approval'
    ],
    subAgents: [
      '6 Central Multi-Agent-System & Meta Agents (mas-heartbeat, mas-swarm-preproduce, mas-calibrate, mas-governance, mas-11-strategies, agents-build-agents)',
      '16 Paired MCP Domain Agents (full 56-tool API coverage)',
      '9 API-Grounded R&D Intelligence Agents'
    ],
    cliCommands: [
      { command: 'ads-multi-agent-system', description: 'Launch Interactive Multi-Agent-System Control Plane' },
      { command: 'ads-multi-agent-system heartbeat --watch --interval 60', description: 'Run continuous Perception & 11-Strategy Event Listener' },
      { command: 'ads-multi-agent-system preproduce -t "B2B SaaS Audits" -c 200', description: 'Generate 200 variants + Vector recall + 5-Persona Swarm' },
      { command: 'ads-multi-agent-system calibrate --min-age 14', description: 'Reconcile Swarm predictions vs live metrics & update persona weights' },
      { command: 'ads-multi-agent-system tier --set TIER_1', description: 'Inspect or configure Autonomy Tier (TIER_0 / TIER_1 / TIER_2)' },
      { command: 'ads-multi-agent-system memory --walter', description: 'Inspect angles rejected by Walter or run filtered semantic memory search' },
      { command: 'ads-multi-agent-system proposals scan', description: 'Run agents-build-agents synthesis into sandboxed staging/' },
      { command: 'ads-multi-agent-system mcp', description: 'Start the 63-tool Stdio MCP server (56 Google Ads + 7 MAS tools)' }
    ],
    safetyGuardrails: [
      'Boots into TIER_1 (Staged PAUSED Execution) by default with validate_only=true pre-flight',
      'TIER_2 requires explicit operator approval (--approve-by) and enforces protectedCampaignIds, minImpressionsBeforePause, maxMutationsPerCycle, maxBudgetShiftPct',
      'agents-build-agents validates generated code in a VM security sandbox and never auto-activates without human approval'
    ],
    idealFor: [
      'Teams wanting the complete all-in-one SWA Google Ads architecture in a single control plane',
      'Long-term episodic vector memory across months of creative tests and Walter vetoes',
      'Continuous account monitoring, closed-loop swarm calibration, and tiered autonomy'
    ],
    tags: ['multi-agent-system', 'control-plane', '63-tools', '31-agents', 'vector-memory', 'heartbeat', 'event-listener', 'closed-loop', 'calibration', 'tiered-autonomy', 'agents-build-agents', 'all-in-one']
  },
  {
    id: 'advanced-google-ads-audit',
    name: 'Advanced Google Ads Audit (11-Strategy SOP Compliance)',
    shortName: 'Advanced Google Ads Audit',
    repoSlug: 'SlavaWagner/advanced-google-ads-audit',
    repoUrl: 'https://github.com/SlavaWagner/advanced-google-ads-audit',
    visualization: buildVisualizationMeta({
      repoSlug: 'SlavaWagner/advanced-google-ads-audit',
      title: 'Advanced Google Ads Audit — System Circuit Architecture',
      alt: 'Advanced Google Ads Audit System Circuit',
      hasDarkTheme: false
    }),
    category: 'Account Auditing & SOP Compliance',
    architectureFamily: 'family-a',
    hasLlmModule: true,
    llmModulePath: 'src/gemini.js',
    llmSignature: 'positional',
    guardType: 'inline-bin-index',
    guardPath: 'bin/index.js',
    hasMcpServer: false,
    mcpServerEntry: null,
    primaryBin: 'advanced-google-ads-audit',
    packageName: 'advanced-google-ads-audit',
    summary:
      'Autonomous Google Ads account audit engine built for High-Ticket Lead Generation. Connects to Google Ads API v26, scans live campaign structures, conversion actions, bidding strategies, RSAs/PMax assets, geo targets, and negative lists, and scores percentage compliance against 11 proprietary Strategy SOPs with a prioritized implementation roadmap.',
    problemSolved:
      'Replaces multi-day manual account spreadsheet audits with an automated 11-SOP compliance scan that pinpoints conversion tracking leaks, bidding misalignment, geo waste, and missing creative diversity.',
    keyCapabilities: [
      'Live Google Ads API v26 SearchStream checkup across campaigns, budgets, bidding, assets, locations, and conversions',
      'Scores percentage compliance across all 11 High-Ticket Lead Gen Strategy SOPs (01-11)',
      'Supports full account audit or targeted single-strategy deep dives (e.g., micro-location-testing, conversion-value-hierarchy)',
      'Generates structured Markdown and JSON audit reports with step-by-step action directives'
    ],
    subAgents: ['AuditAgent (11-Strategy SOP Evaluator & Roadmap Generator)', 'BaseAgent'],
    cliCommands: [
      { command: 'advanced-google-ads-audit setup', description: 'Configure Google Ads OAuth2 credentials (port 8085)' },
      { command: 'advanced-google-ads-audit audit', description: 'Run full 11-Strategy account compliance audit' },
      { command: 'advanced-google-ads-audit micro-location-testing', description: 'Run targeted audit for a specific SOP strategy' },
      { command: 'advanced-google-ads-audit refresh-token', description: 'Refresh OAuth2 access token non-interactively' }
    ],
    safetyGuardrails: [
      'Read-only diagnostic auditing — makes zero live mutations to your Google Ads account',
      'Outputs verifiable JSON & Markdown roadmaps for human review'
    ],
    idealFor: [
      'Onboarding new High-Ticket Lead Gen Google Ads accounts',
      'Benchmarking live accounts against all 11 SWA Google Ads SOPs',
      'Read-only executive audits without mutation risk'
    ],
    tags: ['audit', '11-strategies', 'sop', 'compliance', 'high-ticket', 'lead-gen', 'read-only', 'roadmap', 'diagnostics']
  }
];

export function getAgentById(idOrAlias) {
  if (!idOrAlias) return null;
  const q = String(idOrAlias).trim().toLowerCase();
  const normalized = q.replace(/^https?:\/\/github\.com\/slavawagner\//, '').replace(/\.git$/, '').replace(/\/+$/, '');
  return (
    AGENTS_CATALOG.find(
      (a) =>
        a.id === normalized ||
        a.primaryBin === normalized ||
        a.packageName === normalized ||
        a.shortName.toLowerCase() === normalized ||
        a.repoSlug.toLowerCase() === normalized
    ) || null
  );
}
