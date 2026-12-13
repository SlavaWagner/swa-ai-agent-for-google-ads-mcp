import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

/**
 * Supported target AI CLI runtimes for installing & adapting SWA Google Ads Agents.
 * Each runtime receives an isolated local edition whose AI model inference & runtime guard
 * are adapted to execute natively inside that AI CLI ecosystem.
 */
export const TARGET_RUNTIMES = {
  antigravity: {
    id: 'antigravity',
    displayName: 'Google Antigravity CLI',
    cliCommand: 'agy',
    aliases: ['agy', 'antigravity-cli', 'google-antigravity', 'gemini'],
    aiProvider: 'google-gemini',
    defaultModel: 'gemini-2.5-flash',
    apiKeyEnvVars: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
    configKeyField: 'geminiApiKey',
    cliBridgeCommand: 'agy',
    cliBridgeMode: 'antigravity-bridge',
    sessionEnvPrefixes: ['ANTIGRAVITY_', 'AGY_'],
    sessionEnvExact: ['AGY', 'AGY_SESSION'],
    bypassFlag: '--inside-agy',
    adaptationMode: 'native',
    mcpConfigFormat: 'json-mcpServers',
    getGlobalMcpConfigPath: () => path.join(os.homedir(), '.gemini', 'config', 'mcp_config.json'),
    projectInstructionFile: 'ANTIGRAVITY.md',
    summary:
      'Native runtime for all 7 SWA Google Ads Agents. Uses Google Gemini API (GEMINI_API_KEY) or the interactive Antigravity Agent Bridge and registers MCP servers in ~/.gemini/config/mcp_config.json.'
  },
  'claude-code': {
    id: 'claude-code',
    displayName: 'Claude Code CLI',
    cliCommand: 'claude',
    aliases: ['claude', 'claude-cli', 'anthropic', 'claudecode'],
    aiProvider: 'anthropic-claude',
    defaultModel: 'claude-sonnet-4-20250514',
    apiKeyEnvVars: ['ANTHROPIC_API_KEY'],
    configKeyField: 'anthropicApiKey',
    cliBridgeCommand: 'claude',
    cliBridgeMode: 'claude-cli',
    sessionEnvPrefixes: ['CLAUDE_CODE_', 'CLAUDECODE'],
    sessionEnvExact: ['CLAUDECODE', 'CLAUDE_CODE', 'ANTHROPIC_API_KEY'],
    bypassFlag: '--inside-claude',
    adaptationMode: 'adapted-provider-and-guard',
    mcpConfigFormat: 'json-mcpServers',
    getGlobalMcpConfigPath: () => path.join(os.homedir(), '.claude.json'),
    projectMcpConfigFile: '.mcp.json',
    projectInstructionFile: 'CLAUDE.md',
    summary:
      'Creates a dedicated Claude Code edition where all AI processing routes through Anthropic Claude (via ANTHROPIC_API_KEY Messages API or headless `claude -p` CLI bridge) instead of Antigravity/Gemini. Generates CLAUDE.md, .mcp.json, and .claude/commands/swa-run.md.'
  },
  codex: {
    id: 'codex',
    displayName: 'OpenAI Codex CLI',
    cliCommand: 'codex',
    aliases: ['codex-cli', 'openai-codex', 'openai'],
    aiProvider: 'openai-codex',
    defaultModel: 'gpt-4.1',
    apiKeyEnvVars: ['OPENAI_API_KEY'],
    configKeyField: 'openaiApiKey',
    cliBridgeCommand: 'codex',
    cliBridgeMode: 'codex-cli',
    sessionEnvPrefixes: ['CODEX_', 'OPENAI_'],
    sessionEnvExact: ['CODEX_HOME', 'CODEX_SANDBOX', 'OPENAI_API_KEY'],
    bypassFlag: '--inside-codex',
    adaptationMode: 'adapted-provider-and-guard',
    mcpConfigFormat: 'toml-mcp_servers',
    getGlobalMcpConfigPath: () => path.join(os.homedir(), '.codex', 'config.toml'),
    projectInstructionFile: 'AGENTS.md',
    summary:
      'Creates a dedicated OpenAI Codex CLI edition where all AI processing routes through OpenAI models (via OPENAI_API_KEY Chat Completions API or `codex exec` CLI bridge) instead of Antigravity/Gemini. Generates AGENTS.md and ~/.codex/config.toml MCP entries.'
  },
  copilot: {
    id: 'copilot',
    displayName: 'GitHub Copilot CLI',
    cliCommand: 'copilot',
    aliases: ['copilot-cli', 'github-copilot', 'gh-copilot', 'github-copilot-cli'],
    aiProvider: 'github-copilot',
    defaultModel: 'openai/gpt-4.1',
    apiKeyEnvVars: ['GITHUB_TOKEN', 'GH_TOKEN', 'COPILOT_GITHUB_TOKEN'],
    configKeyField: 'githubToken',
    cliBridgeCommand: 'copilot',
    cliBridgeMode: 'copilot-cli',
    sessionEnvPrefixes: ['COPILOT_', 'GH_COPILOT_'],
    sessionEnvExact: ['COPILOT_CLI', 'GH_TOKEN', 'GITHUB_TOKEN'],
    bypassFlag: '--inside-copilot',
    adaptationMode: 'adapted-provider-and-guard',
    mcpConfigFormat: 'json-mcpServers',
    getGlobalMcpConfigPath: () => path.join(os.homedir(), '.copilot', 'mcp-config.json'),
    projectInstructionFile: path.join('.github', 'copilot-instructions.md'),
    summary:
      'Creates a dedicated GitHub Copilot CLI edition where all AI processing routes through GitHub Models Inference API (GITHUB_TOKEN / GH_TOKEN) or `copilot -p` CLI bridge instead of Antigravity/Gemini. Generates .github/copilot-instructions.md and ~/.copilot/mcp-config.json entries.'
  }
};

export function resolveRuntime(input) {
  if (!input) return null;
  const q = String(input).trim().toLowerCase();
  for (const rt of Object.values(TARGET_RUNTIMES)) {
    if (rt.id === q || rt.cliCommand === q || rt.aliases.includes(q)) {
      return rt;
    }
  }
  return null;
}

export function isCommandAvailable(cmd) {
  const probe = process.platform === 'win32' ? 'where' : 'which';
  const res = spawnSync(probe, [cmd], { encoding: 'utf8', timeout: 3000 });
  return res.status === 0 && Boolean((res.stdout || '').trim());
}

export function detectLocalRuntimes(env = process.env) {
  return Object.values(TARGET_RUNTIMES).map((rt) => {
    const cliInstalled = isCommandAvailable(rt.cliCommand);
    const hasApiKey = rt.apiKeyEnvVars.some((k) => Boolean(env[k]));
    const activeSession =
      rt.sessionEnvExact.some((k) => Boolean(env[k])) ||
      Object.keys(env).some((k) => rt.sessionEnvPrefixes.some((p) => k.startsWith(p)) && Boolean(env[k]));
    return {
      id: rt.id,
      displayName: rt.displayName,
      cliCommand: rt.cliCommand,
      aiProvider: rt.aiProvider,
      defaultModel: rt.defaultModel,
      adaptationMode: rt.adaptationMode,
      globalMcpConfigPath: rt.getGlobalMcpConfigPath(),
      projectInstructionFile: rt.projectInstructionFile,
      detected: {
        cliInstalled,
        hasApiKeyInEnv: hasApiKey,
        activeSessionEnv: activeSession
      },
      summary: rt.summary
    };
  });
}

const REMOTE_CONFIG_PATHS = {
  antigravity: '~/.gemini/config/mcp_config.json',
  'claude-code': '~/.claude.json',
  codex: '~/.codex/config.toml',
  copilot: '~/.copilot/mcp-config.json'
};

/**
 * Pure static runtime catalog for remote (Cloud Run) execution.
 * Performs zero subprocess calls (no spawnSync) and does not inspect server env or filesystem.
 */
export function listStaticRuntimes() {
  return Object.values(TARGET_RUNTIMES).map((rt) => ({
    id: rt.id,
    displayName: rt.displayName,
    cliCommand: rt.cliCommand,
    aiProvider: rt.aiProvider,
    defaultModel: rt.defaultModel,
    adaptationMode: rt.adaptationMode,
    globalMcpConfigPath: REMOTE_CONFIG_PATHS[rt.id] || `~/.${rt.id}/mcp-config.json`,
    projectInstructionFile: rt.projectInstructionFile.replace(/\\/g, '/'),
    detected: {
      cliInstalled: null,
      hasApiKeyInEnv: null,
      activeSessionEnv: null,
      remoteMode: true,
      note: 'Remote Cloud Run mode: local CLI and environment detection is disabled.'
    },
    summary: rt.summary
  }));
}

export function getDefaultInstallRoot() {
  return process.env.SWA_AGENTS_DIR
    ? path.resolve(process.env.SWA_AGENTS_DIR)
    : path.join(os.homedir(), 'swa-google-ads-agents');
}
