import path from 'path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { AGENTS_CATALOG, ELEVEN_GOOGLE_ADS_STRATEGIES, getAgentById } from '../catalog/agentsCatalog.js';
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

export const TOOL_NAMES = [
  'swa_list_agents',
  'swa_get_agent_details',
  'swa_chat_advisor',
  'swa_compare_agents',
  'swa_list_runtimes',
  'swa_plan_installation',
  'swa_install_agent',
  'swa_install_suite',
  'swa_list_installed',
  'swa_generate_mcp_config'
];

/**
 * Creates the SWA AI Agent for Google Ads MCP Server.
 * Supports both local Stdio execution (`mode: 'local'`) and Cloud Run Streamable HTTP (`mode: 'remote'`).
 */
export function createSwaGoogleAdsHubMcpServer({ mode = 'local', publicBaseUrl = null } = {}) {
  const isRemote = mode === 'remote';
  const server = new McpServer({
    name: 'swa-ai-agent-for-google-ads-mcp',
    version: '1.0.0'
  });

  // 1. List all 7 SWA Google Ads Agent systems
  server.registerTool(
    'swa_list_agents',
    {
      title: 'List All 7 SWA Google Ads AI Agent Systems',
      description:
        'Lists all 7 SWA Google Ads AI Agent repositories supported for conversational Q&A and single-prompt multi-runtime installation (Antigravity CLI, Claude Code CLI, OpenAI Codex CLI, GitHub Copilot CLI).',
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
        agents: list.map((a) => ({
          id: a.id,
          name: a.name,
          category: a.category,
          repoUrl: a.repoUrl,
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
      title: 'Get Deep Architecture & Command Details for a SWA Google Ads Agent',
      description:
        'Returns full technical details for any of the 7 SWA Google Ads Agent systems: architecture, sub-agents, CLI commands, safety guardrails, OAuth2 config schema, and runtime adaptation hooks.',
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
        agent,
        ...(include_11_strategies ? { elevenStrategies: ELEVEN_GOOGLE_ADS_STRATEGIES } : {})
      };
    })
  );

  // 3. Conversational SWA Agent Advisor
  server.registerTool(
    'swa_chat_advisor',
    {
      title: 'Chat with SWA Google Ads Agent Advisor',
      description:
        'Ask any question about how the 7 SWA Google Ads Agents work, which agent fits a specific Google Ads use case, the 11 High-Ticket Lead Gen SOPs, safety guardrails, or how single-prompt installation adapts AI inference for Antigravity, Claude Code, Codex CLI, or GitHub Copilot CLI.',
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
      title: 'Compare SWA Google Ads Agent Systems Side-by-Side',
      description:
        'Compares 2 or more (or all 7) SWA Google Ads Agent systems across architecture, LLM hooks, MCP tool counts, mutate safety, and ideal use cases.',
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
          text: JSON.stringify({ agents: AGENTS_CATALOG, elevenStrategies: ELEVEN_GOOGLE_ADS_STRATEGIES }, null, 2)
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
            text: `Use swa_chat_advisor to answer my question thoroughly and recommend the best SWA Google Ads Agent + single-prompt installation command:\n\n${question}`
          }
        }
      ]
    })
  );

  return server;
}
