import path from 'path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  AGENTS_CATALOG,
  ELEVEN_GOOGLE_ADS_STRATEGIES,
  VISUALIZATION_DISPLAY_DIRECTIVE,
  getAgentById
} from '../catalog/agentsCatalog.js';
import { TARGET_RUNTIMES, detectLocalRuntimes, listStaticRuntimes, resolveRuntime } from '../catalog/runtimes.js';
import { answerAdvisorQuestion, compareAgents } from '../chat/advisorEngine.js';
import {
  HUB_ROOT,
  installAgentForRuntime,
  installSuiteForRuntime,
  listInstalledAgents,
  planAgentInstallation
} from '../installer/agentInstaller.js';
import { buildMcpRegistrationSpec, buildRemoteMcpRegistrationSpec, registerMcpServerInRuntime } from '../installer/mcpConfigManager.js';
import { buildRemoteInstallBundle } from '../installer/runtimeAdapter.js';
import { listSops, getSopDetails, chatWithSops, loadSopsKnowledgeBase } from '../sops/sopEngine.js';
import { listOffers, matchNeedsToOffers, negotiateOffer, loadOffersCatalog } from '../offers/negotiationEngine.js';

function jsonResponse(payload) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2)
      }
    ]
  };
}

function errorResponse(err) {
  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: JSON.stringify({ error: true, message: err?.message || String(err) }, null, 2)
      }
    ]
  };
}

function safeTool(fn) {
  return async (args) => {
    try {
      return jsonResponse(await fn(args || {}));
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export const MCP_SERVER_INSTRUCTIONS = [
  'You are connected to the SWA AI Agent for Google Ads MCP Hub (`swa-ai-agent-for-google-ads-mcp`).',
  'All 7 SWA Google Ads AI Agent repositories target Google Ads API v26 and use direct Google Cloud OAuth 2.0 authentication (Google retired Google Ads Developer Tokens on September 9, 2026 — no Developer Token or MCC account is required).',
  'All 7 SWA Google Ads AI Agent repositories in this catalog include official 2D System Circuit Architecture visualizations hosted in each repository (`docs/images/system-circuit.png`, `docs/images/system-circuit.svg`, and `docs/system-circuit.html`, plus dark-theme variants where available).',
  VISUALIZATION_DISPLAY_DIRECTIVE,
  'When the user asks about multiple or all agents (e.g. "show me the 6 agents" or "list all SWA Google Ads agents"), include the corresponding official 2D visualization (`visualization.markdownEmbed`) for EVERY agent presented so users in ChatGPT, Claude, and other AI clients always see the exact official 2D charts.',
  'SOP KNOWLEDGE BASE MODULE: Users and AI agents can chat directly with Slava Wagner\'s Portfolio SOPs (all 6 ClickUp Offer SOP suites in DE & EN with 164 tasks) and all 11 Google Ads High-Ticket SOP Strategy Skills using `swa_list_sops`, `swa_get_sop_details`, and `swa_chat_sops`.',
  'AGENT-TO-AGENT OFFER MATCHING & NEGOTIATION MODULE: Prospects and their own AI agents can run structured needs discovery, match their requirements against Slava Wagner Automations\' 7 current Offers (`01`–`07`), and negotiate phased entry structures, budgets, bundles, and objections using `swa_list_offers`, `swa_match_needs_to_offers`, and `swa_negotiate_offer`.'
].join('\n\n');

const VISUAL_FETCH_CACHE = new Map();
const VISUAL_CACHE_TTL_MS = 15 * 60 * 1000;
const VISUAL_CACHE_MAX_ENTRIES = 24;

async function fetchVisualAssetCached(url, responseType = 'binary') {
  const cacheKey = `${responseType}:${url}`;
  const now = Date.now();
  const cached = VISUAL_FETCH_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'swa-ai-agent-for-google-ads-mcp/1.1.0' }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${url}`);
    }
    const value =
      responseType === 'text'
        ? await res.text()
        : Buffer.from(await res.arrayBuffer()).toString('base64');

    if (VISUAL_FETCH_CACHE.size >= VISUAL_CACHE_MAX_ENTRIES) {
      const oldestKey = VISUAL_FETCH_CACHE.keys().next().value;
      VISUAL_FETCH_CACHE.delete(oldestKey);
    }
    VISUAL_FETCH_CACHE.set(cacheKey, { value, expiresAt: now + VISUAL_CACHE_TTL_MS });
    return value;
  } finally {
    clearTimeout(timer);
  }
}

export const TOOL_NAMES = [
  'swa_list_agents',
  'swa_get_agent_details',
  'swa_get_agent_visual',
  'swa_chat_advisor',
  'swa_compare_agents',
  'swa_list_runtimes',
  'swa_plan_installation',
  'swa_install_agent',
  'swa_install_suite',
  'swa_list_installed',
  'swa_generate_mcp_config',
  'swa_list_sops',
  'swa_get_sop_details',
  'swa_chat_sops',
  'swa_list_offers',
  'swa_match_needs_to_offers',
  'swa_negotiate_offer'
];

/**
 * Creates the SWA AI Agent for Google Ads MCP Server.
 * Supports both local Stdio execution (`mode: 'local'`) and Cloud Run Streamable HTTP (`mode: 'remote'`).
 */
export function createSwaGoogleAdsHubMcpServer({ mode = 'local', publicBaseUrl = null } = {}) {
  const isRemote = mode === 'remote';
  const server = new McpServer(
    {
      name: 'swa-ai-agent-for-google-ads-mcp',
      version: '1.3.0'
    },
    {
      instructions: MCP_SERVER_INSTRUCTIONS
    }
  );

  // 1. List all 7 SWA Google Ads Agent systems
  server.registerTool(
    'swa_list_agents',
    {
      title: 'List All 7 SWA Google Ads AI Agent Systems (with Official 2D Visuals)',
      description:
        'Lists all 7 SWA Google Ads AI Agent repositories supported for conversational Q&A and single-prompt multi-runtime installation (Antigravity CLI, Claude Code CLI, OpenAI Codex CLI, GitHub Copilot CLI), including each repository\'s official 2D System Circuit visualization (`visualization.markdownEmbed`, `imageUrl`, `svgUrl`, `interactiveWidgetUrl`). ALWAYS render the official 2D visualization(s) when presenting these agents to the user.',
      inputSchema: {
        filter_mcp_only: z.boolean().optional().describe('Only return systems that expose their own Google Ads MCP server.'),
        tag: z.string().optional().describe('Optional capability tag filter (e.g. "swarm", "audit", "mcp", "pmax", "recombination").')
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ filter_mcp_only, tag }) => {
      let list = AGENTS_CATALOG;
      if (filter_mcp_only) list = list.filter((a) => a.hasMcpServer);
      if (tag) {
        const q = tag.toLowerCase();
        list = list.filter((a) => a.tags.some((t) => t.includes(q)) || a.category.toLowerCase().includes(q));
      }
      return {
        totalAgents: list.length,
        supportedRuntimes: Object.keys(TARGET_RUNTIMES),
        visualizationDirective: VISUALIZATION_DISPLAY_DIRECTIVE,
        agents: list.map((a) => ({
          id: a.id,
          name: a.name,
          category: a.category,
          repoUrl: a.repoUrl,
          visualization: a.visualization,
          primaryBin: a.primaryBin,
          hasMcpServer: a.hasMcpServer,
          mcpToolCount: a.mcpToolCount || 0,
          usesLlm: a.hasLlmModule,
          summary: a.summary
        }))
      };
    })
  );

  // 2. Get full architecture & command details for one agent
  server.registerTool(
    'swa_get_agent_details',
    {
      title: 'Get Deep Architecture, 2D Visual & Command Details for a SWA Google Ads Agent',
      description:
        'Returns full technical details for any of the 7 SWA Google Ads Agent systems: architecture, official 2D System Circuit visualization (`agent.visualization`), sub-agents, CLI commands, safety guardrails, OAuth2 config schema, and runtime adaptation hooks. ALWAYS display the returned official 2D visualization (via `agent.visualization.markdownEmbed` or by calling `swa_get_agent_visual`) when presenting this agent.',
      inputSchema: {
        agent_id: z
          .string()
          .describe(
            'Agent ID or repo name: ai-ads-pipeline, agent-swarms-predictive-asset-testing, winning-ads-agent-for-google-ads, ads-automation-kit, swa-google-ads-mcp, ads-multi-agent-system, or advanced-google-ads-audit'
          ),
        include_11_strategies: z.boolean().optional().default(false)
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ agent_id, include_11_strategies }) => {
      const agent = getAgentById(agent_id);
      if (!agent) {
        throw new Error(`Unknown agent "${agent_id}". Valid IDs: ${AGENTS_CATALOG.map((a) => a.id).join(', ')}`);
      }
      return {
        visualizationDirective: VISUALIZATION_DISPLAY_DIRECTIVE,
        agent,
        ...(include_11_strategies ? { elevenStrategies: ELEVEN_GOOGLE_ADS_STRATEGIES } : {})
      };
    })
  );

  // 2b. Dedicated Official 2D Architecture Visualization fetcher (Markdown / Native MCP Image / Standalone SVG)
  server.registerTool(
    'swa_get_agent_visual',
    {
      title: 'Get Official 2D System Circuit Visualization for SWA Google Ads Agent(s)',
      description:
        'Retrieves the official 2D System Circuit Architecture visualization for any SWA Google Ads Agent repository (or all agents when agent_id="all"). Supports: format="image" (returns a native MCP image/png content block + Markdown embed for Claude, ChatGPT, and MCP clients), format="svg" (returns exact official standalone SVG markup for verbatim SVG/Artifact rendering), and format="markdown" (lightweight URLs & Markdown embeds). Always use this official 2D chart rather than drawing custom ASCII/Mermaid diagrams.',
      inputSchema: {
        agent_id: z
          .string()
          .default('all')
          .describe(
            'Agent ID or repo name, or "all" to return official 2D visualization metadata & Markdown embeds for all 7 SWA repositories.'
          ),
        format: z
          .enum(['image', 'svg', 'markdown'])
          .optional()
          .default('image')
          .describe(
            'Output format: "image" returns a native MCP image/png block (best for Claude/visual MCP hosts), "svg" returns the exact official standalone SVG markup, "markdown" returns lightweight URLs & Markdown embeds (best for ChatGPT or multi-agent lists).'
          ),
        theme: z
          .enum(['light', 'dark'])
          .optional()
          .default('light')
          .describe('Preferred chart theme ("light" or "dark"; falls back to "light" if a repository only ships the light variant).')
      },
      annotations: { readOnlyHint: true }
    },
    async (args = {}) => {
      try {
        const rawId = String(args.agent_id || 'all').trim().toLowerCase();
        const format = args.format || 'image';
        const theme = args.theme || 'light';

        if (rawId === 'all') {
          return jsonResponse({
            totalVisuals: AGENTS_CATALOG.length,
            visualizationDirective: VISUALIZATION_DISPLAY_DIRECTIVE,
            visuals: AGENTS_CATALOG.map((a) => ({
              id: a.id,
              name: a.name,
              repoUrl: a.repoUrl,
              visualization: a.visualization
            }))
          });
        }

        const agent = getAgentById(rawId);
        if (!agent) {
          throw new Error(`Unknown agent "${args.agent_id}". Valid IDs: all, ${AGENTS_CATALOG.map((a) => a.id).join(', ')}`);
        }

        const vis = agent.visualization;
        const effectiveTheme = theme === 'dark' && vis.darkImageUrl ? 'dark' : 'light';
        const chosenImageUrl = effectiveTheme === 'dark' ? vis.darkImageUrl : vis.imageUrl;
        const chosenSvgUrl = effectiveTheme === 'dark' && vis.darkSvgUrl ? vis.darkSvgUrl : vis.svgUrl;
        const chosenMarkdown = `![${vis.alt}](${chosenImageUrl})`;

        if (format === 'markdown') {
          return jsonResponse({
            agentId: agent.id,
            name: agent.name,
            repoUrl: agent.repoUrl,
            theme: effectiveTheme,
            visualization: vis,
            recommendedMarkdown: chosenMarkdown,
            visualizationDirective: VISUALIZATION_DISPLAY_DIRECTIVE
          });
        }

        if (format === 'svg') {
          let svgMarkup = null;
          let fetchWarning = null;
          try {
            svgMarkup = await fetchVisualAssetCached(chosenSvgUrl, 'text');
          } catch (fetchErr) {
            fetchWarning = fetchErr?.message || String(fetchErr);
          }
          return jsonResponse({
            agentId: agent.id,
            name: agent.name,
            repoUrl: agent.repoUrl,
            theme: effectiveTheme,
            visualization: vis,
            recommendedMarkdown: chosenMarkdown,
            visualizationDirective: VISUALIZATION_DISPLAY_DIRECTIVE,
            ...(svgMarkup ? { svgMarkup } : { fetchWarning })
          });
        }

        // format === 'image': return both text metadata/markdown AND native MCP image/png block
        let base64Png = null;
        let fetchWarning = null;
        try {
          base64Png = await fetchVisualAssetCached(chosenImageUrl, 'binary');
        } catch (fetchErr) {
          fetchWarning = fetchErr?.message || String(fetchErr);
        }

        const content = [
          {
            type: 'text',
            text: JSON.stringify(
              {
                agentId: agent.id,
                name: agent.name,
                repoUrl: agent.repoUrl,
                theme: effectiveTheme,
                visualization: vis,
                recommendedMarkdown: chosenMarkdown,
                visualizationDirective: VISUALIZATION_DISPLAY_DIRECTIVE,
                ...(fetchWarning ? { fetchWarning } : {})
              },
              null,
              2
            )
          }
        ];

        if (base64Png) {
          content.push({
            type: 'image',
            data: base64Png,
            mimeType: 'image/png'
          });
        }

        return { content };
      } catch (err) {
        return errorResponse(err);
      }
    }
  );

  // 3. Conversational SWA Agent Advisor
  server.registerTool(
    'swa_chat_advisor',
    {
      title: 'Chat with SWA Google Ads Agent Advisor',
      description:
        'Ask any question about how the 7 SWA Google Ads Agents work, which agent fits a specific Google Ads use case, the 11 High-Ticket Lead Gen SOPs, safety guardrails, or how single-prompt installation adapts AI inference for Antigravity, Claude Code, Codex CLI, or GitHub Copilot CLI. Returns official 2D architecture visualizations (`recommendedAgents[*].visualization`) that MUST be displayed when presenting the recommended agents.',
      inputSchema: {
        question: z.string().min(2).describe('Your question in natural language.'),
        preferred_runtime: z
          .enum(['antigravity', 'claude-code', 'codex', 'copilot'])
          .optional()
          .describe('Optional preferred target AI CLI runtime for tailored installation instructions.'),
        focus_agent: z.string().optional().describe('Optional specific agent ID to focus the explanation on.')
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ question, preferred_runtime, focus_agent }) => {
      return answerAdvisorQuestion(question, {
        preferredRuntime: preferred_runtime || null,
        focusAgent: focus_agent || null
      });
    })
  );

  // 4. Side-by-side comparison matrix
  server.registerTool(
    'swa_compare_agents',
    {
      title: 'Compare SWA Google Ads Agent Systems Side-by-Side (with Official 2D Visuals)',
      description:
        'Compares 2 or more (or all 7) SWA Google Ads Agent systems across architecture, official 2D visualizations, LLM hooks, MCP tool counts, mutate safety, and ideal use cases. ALWAYS display each compared agent\'s official 2D visualization (`visualization.markdownEmbed` or `swa_get_agent_visual`).',
      inputSchema: {
        agent_ids: z.array(z.string()).optional().describe('Optional list of agent IDs to compare; omit to compare all 7.')
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ agent_ids }) => compareAgents(agent_ids))
  );

  // 5. Inspect supported AI CLI runtimes & detect local environment
  server.registerTool(
    'swa_list_runtimes',
    {
      title: 'List Supported AI CLI Runtimes & Detect Local Environment',
      description:
        'Lists all 4 supported target AI CLI runtimes (antigravity, claude-code, codex, copilot), their AI model backends, MCP config paths, and detects which CLIs and API keys are available locally.',
      inputSchema: {},
      annotations: { readOnlyHint: true }
    },
    safeTool(async () => ({
      executionMode: isRemote ? 'remote' : 'local',
      runtimes: isRemote ? listStaticRuntimes() : detectLocalRuntimes(process.env)
    }))
  );

  // 6. Pre-flight installation & adaptation planner (dry-run)
  server.registerTool(
    'swa_plan_installation',
    {
      title: 'Preview Multi-Runtime Installation & Adaptation Plan (Dry-Run)',
      description:
        'Previews the exact local folder, LLM provider adaptation (src/swaRuntimeProvider.js + src/gemini.js), runtime guard adaptation (src/guard.js or bin/index.js), native instruction files, and MCP config changes before installing.',
      inputSchema: {
        agent_id: z.string().describe('Target SWA agent repository ID.'),
        runtime: z.enum(['antigravity', 'claude-code', 'codex', 'copilot']).describe('Target AI CLI runtime.'),
        target_dir: z.string().optional().describe('Optional custom local installation directory.'),
        model: z.string().optional().describe('Optional override AI model name for the adapted edition.'),
        bridge_mode: z.enum(['auto', 'api', 'cli', 'interactive']).optional().default('auto')
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ agent_id, runtime, target_dir, model, bridge_mode }) => {
      return planAgentInstallation({
        agentId: agent_id,
        runtimeId: runtime,
        targetDir: target_dir || null,
        model: model || null,
        bridgeMode: bridge_mode
      });
    })
  );

  // 7. Single-Prompt Installer & Multi-Runtime Adapter
  server.registerTool(
    'swa_install_agent',
    {
      title: 'Single-Prompt Install & Runtime-Adapt a SWA Google Ads Agent',
      description:
        'Clones one of the 7 SWA Google Ads Agent repos into an isolated local runtime directory and adapts all AI model processing and runtime guards to run natively inside Google Antigravity CLI, Claude Code CLI, OpenAI Codex CLI, or GitHub Copilot CLI.',
      inputSchema: {
        agent_id: z.string().describe('Agent ID or GitHub URL of one of the 7 SWA Google Ads Agent repos.'),
        runtime: z
          .enum(['antigravity', 'claude-code', 'codex', 'copilot'])
          .describe('Target AI CLI runtime that will execute this local edition.'),
        target_dir: z.string().optional().describe('Optional custom install path (defaults to ~/swa-google-ads-agents/<runtime>/<agent_id>).'),
        model: z.string().optional().describe('Optional custom AI model name (e.g. claude-sonnet-4-20250514, gpt-4.1, openai/gpt-4.1, gemini-2.5-flash).'),
        bridge_mode: z.enum(['auto', 'api', 'cli', 'interactive']).optional().default('auto'),
        run_npm_install: z.boolean().optional().default(true).describe('Automatically run npm install inside the cloned edition.'),
        overwrite: z.boolean().optional().default(false).describe('Overwrite existing installation directory if present.'),
        existing_config_path: z.string().optional().describe('Optional path to an existing Google Ads OAuth2 config.json to copy into the new edition.'),
        register_mcp: z
          .boolean()
          .optional()
          .default(false)
          .describe('If the agent exposes an MCP server, automatically register it into the selected runtime global MCP config.')
      },
      annotations: { readOnlyHint: false }
    },
    safeTool(async (args) => {
      if (isRemote) {
        const agent = getAgentById(args.agent_id);
        if (!agent) {
          throw new Error(`Unknown agent "${args.agent_id}". Valid IDs: ${AGENTS_CATALOG.map((a) => a.id).join(', ')}`);
        }
        return buildRemoteInstallBundle({
          agent,
          runtimeId: args.runtime,
          targetDir: args.target_dir || null,
          model: args.model || null,
          bridgeMode: args.bridge_mode,
          runNpmInstall: args.run_npm_install
        });
      }
      return installAgentForRuntime({
        agentId: args.agent_id,
        runtimeId: args.runtime,
        targetDir: args.target_dir || null,
        model: args.model || null,
        bridgeMode: args.bridge_mode,
        runNpmInstall: args.run_npm_install,
        overwrite: args.overwrite,
        existingConfigPath: args.existing_config_path || null,
        registerMcp: args.register_mcp
      });
    })
  );

  // 8. Batch Suite Installer
  server.registerTool(
    'swa_install_suite',
    {
      title: 'Install Multiple (or All 7) SWA Google Ads Agents for a Target AI CLI',
      description:
        'Batch installs and runtime-adapts a chosen subset (or all 7) SWA Google Ads Agents for Antigravity CLI, Claude Code CLI, OpenAI Codex CLI, or GitHub Copilot CLI in a single command.',
      inputSchema: {
        runtime: z.enum(['antigravity', 'claude-code', 'codex', 'copilot']).describe('Target AI CLI runtime.'),
        agent_ids: z.array(z.string()).optional().describe('Subset of agent IDs to install; omit to install all 7.'),
        install_root: z.string().optional().describe('Optional root directory (defaults to ~/swa-google-ads-agents).'),
        model: z.string().optional(),
        bridge_mode: z.enum(['auto', 'api', 'cli', 'interactive']).optional().default('auto'),
        run_npm_install: z.boolean().optional().default(true),
        overwrite: z.boolean().optional().default(false),
        existing_config_path: z.string().optional(),
        register_mcp: z.boolean().optional().default(false)
      },
      annotations: { readOnlyHint: false }
    },
    safeTool(async (args) => {
      if (isRemote) {
        const ids =
          Array.isArray(args.agent_ids) && args.agent_ids.length > 0
            ? args.agent_ids
            : AGENTS_CATALOG.map((a) => a.id);
        const bundles = ids.map((id) => {
          const agent = getAgentById(id);
          if (!agent) throw new Error(`Unknown agent "${id}".`);
          const root = args.install_root ? `${args.install_root.replace(/\/+$/, '')}/${args.runtime}/${agent.id}` : null;
          return buildRemoteInstallBundle({
            agent,
            runtimeId: args.runtime,
            targetDir: root,
            model: args.model || null,
            bridgeMode: args.bridge_mode,
            runNpmInstall: args.run_npm_install
          });
        });
        return {
          executionMode: 'remote-suite-bundle',
          runtime: args.runtime,
          requestedCount: bundles.length,
          bundles
        };
      }
      return installSuiteForRuntime({
        agentIds: args.agent_ids || null,
        runtimeId: args.runtime,
        installRoot: args.install_root || null,
        model: args.model || null,
        bridgeMode: args.bridge_mode,
        runNpmInstall: args.run_npm_install,
        overwrite: args.overwrite,
        existingConfigPath: args.existing_config_path || null,
        registerMcp: args.register_mcp
      });
    })
  );

  // 9. List locally installed editions
  server.registerTool(
    'swa_list_installed',
    {
      title: 'List Locally Installed SWA Google Ads Agent Editions',
      description:
        'Lists all locally installed and runtime-adapted SWA Google Ads Agent copies on this machine across Antigravity, Claude Code, Codex CLI, and GitHub Copilot CLI.',
      inputSchema: {
        runtime: z.enum(['antigravity', 'claude-code', 'codex', 'copilot']).optional()
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ runtime }) => {
      if (isRemote) {
        return {
          executionMode: 'remote',
          message:
            'This MCP server is running remotely on Google Cloud Run and cannot inspect your local filesystem. Inspect ~/swa-google-ads-agents locally on your machine to view your installed runtime editions.',
          defaultLocalPath: '~/swa-google-ads-agents/<runtime>/<agent_id>'
        };
      }
      return listInstalledAgents({ runtimeId: runtime || null });
    })
  );

  // 10. Generate or write MCP registration config for any of the 4 runtimes
  server.registerTool(
    'swa_generate_mcp_config',
    {
      title: 'Generate or Register MCP Config for Antigravity, Claude Code, Codex, or Copilot',
      description:
        'Generates (and optionally writes) ready-to-use MCP configuration blocks (JSON or Codex TOML) for this Hub MCP server (local Stdio or Cloud Run Streamable HTTP) or for an installed SWA Google Ads MCP edition.',
      inputSchema: {
        runtime: z.enum(['antigravity', 'claude-code', 'codex', 'copilot']).describe('Target AI CLI runtime.'),
        target: z
          .enum(['hub', 'installed-agent'])
          .optional()
          .default('hub')
          .describe('Register this SWA Hub MCP server ("hub") or a specific installed SWA agent ("installed-agent").'),
        transport: z
          .enum(['auto', 'stdio', 'remote-http'])
          .optional()
          .default('auto')
          .describe('MCP transport type ("remote-http" for Cloud Run URL, "stdio" for local clone).'),
        remote_url: z.string().optional().describe('Optional Cloud Run base URL or /mcp endpoint when transport="remote-http".'),
        agent_id: z.string().optional().describe('Required when target="installed-agent" (must be an MCP-enabled agent).'),
        write_to_config: z
          .boolean()
          .optional()
          .default(false)
          .describe('When true (local Stdio mode only), safely merges the entry into the runtime MCP config file on disk.')
      },
      annotations: { readOnlyHint: false }
    },
    safeTool(async ({ runtime, target, transport, remote_url, agent_id, write_to_config }) => {
      const rt = resolveRuntime(runtime);
      if (!rt) throw new Error(`Unsupported runtime "${runtime}".`);

      const effectiveTransport =
        transport === 'auto' ? (isRemote || remote_url ? 'remote-http' : 'stdio') : transport;

      if (target === 'hub' && effectiveTransport === 'remote-http') {
        const baseUrl = remote_url || publicBaseUrl || 'https://mcp.slavawagner.de';
        return {
          ...buildRemoteMcpRegistrationSpec({
            runtimeId: rt.id,
            serverName: 'swa-ai-agent-for-google-ads-mcp',
            remoteUrl: baseUrl
          }),
          written: false
        };
      }

      let serverName = 'swa-ai-agent-for-google-ads-mcp';
      let serverScriptPath = path.join(HUB_ROOT, 'bin', 'mcp-server.js');
      let env = {};

      if (target === 'installed-agent') {
        const agent = getAgentById(agent_id);
        if (!agent || !agent.hasMcpServer) {
          throw new Error(
            'agent_id must be an MCP-enabled SWA repo: swa-google-ads-mcp, ads-automation-kit, or ads-multi-agent-system.'
          );
        }
        if (isRemote) {
          serverName = `${agent.mcpServerName}-${rt.id}`;
          serverScriptPath = `/path/to/swa-google-ads-agents/${rt.id}/${agent.id}/${agent.mcpServerEntry}`;
          return {
            ...buildMcpRegistrationSpec({ runtimeId: rt.id, serverName, serverScriptPath, env }),
            written: false,
            note: 'Replace /path/to/swa-google-ads-agents with your local home directory path.'
          };
        }
        const installed = listInstalledAgents({ runtimeId: rt.id }).installations.find(
          (i) => i.agentId === agent.id && i.existsOnDisk
        );
        if (!installed) {
          throw new Error(
            `No local ${rt.id} installation found for "${agent.id}". Run swa_install_agent first.`
          );
        }
        serverName = `${agent.mcpServerName}-${rt.id}`;
        serverScriptPath = path.join(installed.targetDir, agent.mcpServerEntry);
      }

      if (write_to_config && !isRemote) {
        return registerMcpServerInRuntime({
          runtimeId: rt.id,
          serverName,
          serverScriptPath,
          env,
          dryRun: false
        });
      }

      return {
        ...buildMcpRegistrationSpec({ runtimeId: rt.id, serverName, serverScriptPath, env }),
        written: false
      };
    })
  );

  // 11. List Portfolio SOPs & 11 Google Ads Strategy Skills
  server.registerTool(
    'swa_list_sops',
    {
      title: 'List SWA Portfolio SOPs (ClickUp Offers) & 11 Google Ads Strategy Skills',
      description:
        'Lists all Slava Wagner Automations Portfolio Strategy SOPs (all 6 ClickUp Offer SOP blueprints in DE/EN with 164 structured tasks) and all 11 Google Ads High-Ticket SOP Strategy Skills (01-conversion-value-hierarchy through 11-kuenstliche-budget-ueberhoehung).',
      inputSchema: {
        source: z
          .enum(['all', 'clickup', 'google-ads'])
          .optional()
          .default('all')
          .describe('Filter by SOP source: "all", "clickup" (Portfolio Offers), or "google-ads" (11 Strategy Skills).'),
        language: z
          .enum(['ALL', 'DE', 'EN'])
          .optional()
          .default('ALL')
          .describe('Language filter for ClickUp Portfolio SOP suites (DE, EN, or ALL).'),
        portfolio: z.string().optional().describe('Optional keyword filter (e.g. "Google Ads", "Meta", "YouTube", "Instagram", "Forecasting", "ROAS").')
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ source, language, portfolio }) => listSops({ source, language, portfolio }))
  );

  // 12. Get full operative SOP details
  server.registerTool(
    'swa_get_sop_details',
    {
      title: 'Get Full Operative SOP Guide (Google Ads Strategy Skill or ClickUp Portfolio SOP/Task)',
      description:
        'Returns the complete step-by-step SOP guide, Definition of Done, KPIs, and tools for any Google Ads Strategy Skill (e.g. "01-conversion-value-hierarchy", "06-budget-shifting"), any ClickUp Portfolio SOP suite, or any individual ClickUp Task-ID (e.g. "GA-01", "META-04", "YT-05", "AIC-11").',
      inputSchema: {
        sop_id: z
          .string()
          .min(1)
          .describe('Strategy ID/number (e.g. "01-conversion-value-hierarchy" or "06"), ClickUp suite ID, or ClickUp Task-ID (e.g. "GA-01").'),
        include_tasks: z.boolean().optional().default(true).describe('When retrieving a full ClickUp suite, include all detailed task SOP steps.')
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ sop_id, include_tasks }) => getSopDetails({ sopId: sop_id, includeTasks: include_tasks }))
  );

  // 13. Conversational Chat with SOPs
  server.registerTool(
    'swa_chat_sops',
    {
      title: 'Chat with SWA Portfolio SOPs & 11 Google Ads Strategy Skills',
      description:
        'Conversational Q&A over Slava Wagner\'s entire SOP knowledge base (ClickUp Portfolio Strategies + 11 Google Ads SOP Strategy Skills). Ask any operational or strategic marketing question in German or English to retrieve exact SOP steps, KPIs, frameworks, and tools.',
      inputSchema: {
        question: z.string().min(2).describe('Your question about Google Ads SOPs, Meta Ads, Instagram, YouTube Shorts, AI Agent Consulting, or Forecasting SOPs.'),
        language: z.enum(['DE', 'EN', 'ALL']).optional().default('DE').describe('Preferred language for ClickUp Portfolio SOP matches.'),
        scope: z.enum(['all', 'clickup', 'google-ads']).optional().default('all').describe('Search across all SOPs, only ClickUp portfolio SOPs, or only the 11 Google Ads strategies.'),
        max_results: z.number().int().min(1).max(10).optional().default(5)
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ question, language, scope, max_results }) =>
      chatWithSops(question, { language, scope, maxResults: max_results })
    )
  );

  // 14. List all 7 current SWA Offers
  server.registerTool(
    'swa_list_offers',
    {
      title: 'List All 7 Current Slava Wagner Automations Offers & Conditions',
      description:
        'Lists all 7 current Slava Wagner Automations (SWA) Offers (01 Ads Offers PMF Roadmap, 02 Refinancing Offers & Ads, 03 Google Ads Lead Gen 840€, 04 Meta Ads Lead Gen, 05 Instagram Abo-Maximierung, 06 YouTube Shorts 1M Views Kit, 07 Google Ads & AI Agent Use Case Consulting) with transparent pricing, deliverables, benchmarks, and monthly cancellation terms.',
      inputSchema: {
        channel: z.string().optional().describe('Optional channel filter (e.g. "google-ads", "meta-ads", "instagram", "youtube", "bigquery").'),
        max_monthly_net_eur: z.number().optional().describe('Optional maximum monthly net budget filter in EUR.')
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async ({ channel, max_monthly_net_eur }) =>
      listOffers({ channel, maxMonthlyNetEur: max_monthly_net_eur ?? null })
    )
  );

  // 15. Agent-to-Agent Needs Discovery & Offer Matching
  server.registerTool(
    'swa_match_needs_to_offers',
    {
      title: 'Agent-to-Agent Needs Discovery & SWA Offer Matching Engine',
      description:
        'Enables prospects or their own AI agents to submit business goals, pain points, channels, budget, sales cycle, and team setup to receive a scored 0-100% Fit Match against all 7 Slava Wagner Automations Offers, a recommended phased roadmap, and open discovery questions.',
      inputSchema: {
        prospect_brief: z.string().optional().default('').describe('Free-text description of the customer situation, goals, and challenges.'),
        goals: z.array(z.string()).optional().default([]).describe('Explicit business/marketing goals.'),
        pain_points: z.array(z.string()).optional().default([]).describe('Current bottlenecks or pain points (e.g. high CPL, long sales cycle, missing PMF, manual ad ops).'),
        channels: z.array(z.string()).optional().default([]).describe('Target channels (e.g. "google-ads", "meta-ads", "instagram", "youtube", "microsoft-ads").'),
        monthly_ad_budget_eur: z.number().optional().describe('Planned monthly media ad spend in EUR.'),
        monthly_service_budget_eur: z.number().optional().describe('Available monthly service/consulting budget (net EUR).'),
        sales_cycle_months: z.number().optional().describe('Typical sales cycle length in months.'),
        team_setup: z.enum(['unknown', 'founder', 'inhouse', 'agency']).optional().default('unknown').describe('Client team structure.'),
        has_pmf: z.boolean().optional().describe('Whether the client already has proven Product-Market-Fit in paid ads.'),
        wants_ai_infrastructure: z.boolean().optional().default(false).describe('True if the client wants to build their own AI agent / MCP infrastructure.'),
        language: z.enum(['DE', 'EN']).optional().default('DE')
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async (args) =>
      matchNeedsToOffers({
        prospectBrief: args.prospect_brief,
        goals: args.goals,
        painPoints: args.pain_points,
        channels: args.channels,
        monthlyAdBudgetEur: args.monthly_ad_budget_eur ?? null,
        monthlyServiceBudgetEur: args.monthly_service_budget_eur ?? null,
        salesCycleMonths: args.sales_cycle_months ?? null,
        teamSetup: args.team_setup,
        hasPmf: args.has_pmf ?? null,
        wantsAiInfrastructure: Boolean(args.wants_ai_infrastructure),
        language: args.language
      })
    )
  );

  // 16. Agent-to-Agent Negotiation & Proposal Builder
  server.registerTool(
    'swa_negotiate_offer',
    {
      title: 'Agent-to-Agent Offer Negotiation, Objection Handling & Proposal Builder',
      description:
        'Allows prospects or their AI agents to negotiate scope, phased entry paths, budget limits, bundle sequences, and objections against Slava Wagner Automations\' 7 Offers within official commercial guardrails (monthly cancellation, 100% client ownership) and generates a structured Markdown proposal.',
      inputSchema: {
        offer_ids: z
          .array(z.string())
          .optional()
          .default([])
          .describe('Target offer IDs or numbers (e.g. ["03-google-ads-lead-gen-840", "07-google-ads-ai-agent-consulting"]). Omit to auto-match from client_agent_summary.'),
        client_agent_summary: z.string().optional().default('').describe('Summary of the customer\'s situation, negotiation position, or counter-proposal.'),
        target_monthly_budget_eur: z.number().optional().describe('Customer target monthly net service budget in EUR.'),
        target_setup_budget_eur: z.number().optional().describe('Customer target one-time setup budget in EUR (if any).'),
        objections: z.array(z.string()).optional().default([]).describe('Explicit objections or concerns (e.g. "long sales cycle", "too expensive", "no long contract", "want inhouse transfer").'),
        requested_adjustments: z.array(z.string()).optional().default([]).describe('Requested scope adjustments, phased rollouts, or bundle wishes.'),
        preferred_start: z.string().optional().default('sofort / nächster Monat'),
        language: z.enum(['DE', 'EN']).optional().default('DE')
      },
      annotations: { readOnlyHint: true }
    },
    safeTool(async (args) =>
      negotiateOffer({
        offerIds: args.offer_ids,
        clientAgentSummary: args.client_agent_summary,
        targetMonthlyBudgetEur: args.target_monthly_budget_eur ?? null,
        targetSetupBudgetEur: args.target_setup_budget_eur ?? null,
        objections: args.objections,
        requestedAdjustments: args.requested_adjustments,
        preferredStart: args.preferred_start,
        language: args.language
      })
    )
  );

  // Native MCP Resources
  server.registerResource(
    'swa-agents-catalog',
    'swa://catalog/agents',
    {
      title: 'SWA Google Ads AI Agents Catalog (All 7 Systems)',
      description: 'Complete structured JSON metadata for all 7 SWA Google Ads AI Agent repositories and 11 SOP strategies.',
      mimeType: 'application/json'
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(
            {
              visualizationDirective: VISUALIZATION_DISPLAY_DIRECTIVE,
              agents: AGENTS_CATALOG,
              elevenStrategies: ELEVEN_GOOGLE_ADS_STRATEGIES
            },
            null,
            2
          )
        }
      ]
    })
  );

  server.registerResource(
    'swa-runtimes-catalog',
    'swa://catalog/runtimes',
    {
      title: 'Supported AI CLI Runtimes Matrix',
      description: 'Live detection and configuration reference for Antigravity CLI, Claude Code CLI, OpenAI Codex CLI, and GitHub Copilot CLI.',
      mimeType: 'application/json'
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(
            {
              executionMode: isRemote ? 'remote' : 'local',
              runtimes: isRemote ? listStaticRuntimes() : detectLocalRuntimes(process.env)
            },
            null,
            2
          )
        }
      ]
    })
  );

  server.registerResource(
    'swa-installed-agents',
    'swa://catalog/installed',
    {
      title: 'Locally Installed SWA Agent Editions',
      description: 'Live registry of all locally installed and runtime-adapted SWA Google Ads Agent editions.',
      mimeType: 'application/json'
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(
            isRemote
              ? {
                  executionMode: 'remote',
                  message:
                    'This MCP server is running remotely on Google Cloud Run and cannot inspect your local filesystem. Inspect ~/swa-google-ads-agents locally on your machine to view your installed runtime editions.',
                  defaultLocalPath: '~/swa-google-ads-agents/<runtime>/<agent_id>'
                }
              : listInstalledAgents(),
            null,
            2
          )
        }
      ]
    })
  );

  server.registerResource(
    'swa-sops-knowledge-base',
    'swa://catalog/sops',
    {
      title: 'SWA Portfolio SOPs & 11 Google Ads Strategy Skills',
      description: 'Complete structured SOP knowledge base covering all 6 ClickUp Offer SOP suites (DE/EN) and 11 Google Ads SOP strategies.',
      mimeType: 'application/json'
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(loadSopsKnowledgeBase(), null, 2)
        }
      ]
    })
  );

  server.registerResource(
    'swa-offers-catalog',
    'swa://catalog/offers',
    {
      title: 'Slava Wagner Automations — 7 Current Offers & Negotiation Guardrails',
      description: 'Structured catalog of all 7 current SWA Offers (01–07) with pricing, deliverables, benchmarks, and commercial negotiation guardrails.',
      mimeType: 'application/json'
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(loadOffersCatalog(), null, 2)
        }
      ]
    })
  );

  // Native MCP Prompts
  server.registerPrompt(
    'swa-single-prompt-install',
    {
      title: 'Single-Prompt Install a SWA Google Ads Agent for Your AI CLI',
      description: 'Guided single-prompt installation & AI runtime adaptation workflow.',
      argsSchema: {
        agent_id: z.string().optional().describe('Target SWA agent repository ID (or leave empty to choose).'),
        runtime: z.enum(['antigravity', 'claude-code', 'codex', 'copilot']).optional().describe('Preferred AI CLI runtime.')
      }
    },
    ({ agent_id, runtime }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `I want to install a SWA Google Ads AI Agent on my machine using swa-ai-agent-for-google-ads-mcp.`,
              agent_id ? `Target agent: ${agent_id}` : `First call swa_list_agents and help me pick the best agent for my goal.`,
              runtime
                ? `Target AI CLI runtime: ${runtime}. Preview with swa_plan_installation first, then run swa_install_agent so AI processing is adapted to ${runtime}.`
                : `Call swa_list_runtimes to detect my available AI CLI (Antigravity CLI, Claude Code CLI, OpenAI Codex CLI, or GitHub Copilot CLI), ask me which runtime I prefer, preview with swa_plan_installation, and then execute swa_install_agent.`
            ].join('\n')
          }
        }
      ]
    })
  );

  server.registerPrompt(
    'swa-ask-advisor',
    {
      title: 'Chat with the SWA Google Ads Agent Advisor',
      description: 'Ask anything about the 7 SWA Google Ads Agent systems, workflows, 11 SOPs, and multi-runtime setup.',
      argsSchema: {
        question: z.string().describe('Your question about SWA Google Ads Agents or strategies.')
      }
    },
    ({ question }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Use swa_chat_advisor to answer my question thoroughly, display the official 2D System Circuit architecture visualization(s) for every recommended agent (using visualization.markdownEmbed or swa_get_agent_visual), and recommend the best SWA Google Ads Agent + single-prompt installation command:\n\n${question}`
          }
        }
      ]
    })
  );

  server.registerPrompt(
    'swa-chat-with-sops',
    {
      title: 'Chat with SWA Portfolio SOPs & 11 Google Ads Strategy Skills',
      description: 'Ask practical step-by-step questions about Slava Wagner\'s Portfolio SOPs (ClickUp Offers) and 11 Google Ads SOP Strategies.',
      argsSchema: {
        question: z.string().describe('Your operational or strategic SOP question.')
      }
    },
    ({ question }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Use swa_chat_sops (and swa_get_sop_details if full steps are needed) to answer my SOP question with concrete ClickUp Task-IDs, Strategy numbers (01-11), KPIs, and actionable steps:\n\n${question}`
          }
        }
      ]
    })
  );

  server.registerPrompt(
    'swa-agent-negotiate-match',
    {
      title: 'Agent-to-Agent Needs Discovery, Offer Matching & Negotiation',
      description: 'Match a prospect\'s needs against Slava Wagner Automations\' 7 Offers and negotiate an optimal entry/bundle proposal.',
      argsSchema: {
        prospect_brief: z.string().describe('Describe the customer goals, budget, channels, sales cycle, or objections.')
      }
    },
    ({ prospect_brief }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Act as an Agent-to-Agent Matching & Negotiation facilitator. First call swa_match_needs_to_offers using the brief below, present the top ranked Slava Wagner Automations Offers with Fit Scores and pricing, clarify any missing discovery questions, and call swa_negotiate_offer to produce a concrete phased proposal:\n\n${prospect_brief}`
          }
        }
      ]
    })
  );

  return server;
}
