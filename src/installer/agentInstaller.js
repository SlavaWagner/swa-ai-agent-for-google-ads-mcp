import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import { AGENTS_CATALOG, getAgentById } from '../catalog/agentsCatalog.js';
import { getDefaultInstallRoot, resolveRuntime } from '../catalog/runtimes.js';
import { adaptRepositoryForRuntime, buildAdaptationPlan } from './runtimeAdapter.js';
import { buildMcpRegistrationSpec, registerMcpServerInRuntime } from './mcpConfigManager.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const HUB_ROOT = path.resolve(__dirname, '..', '..');

export function getStorageDir() {
  return process.env.SWA_HUB_STORAGE_DIR
    ? path.resolve(process.env.SWA_HUB_STORAGE_DIR)
    : path.join(HUB_ROOT, 'storage');
}

function getRegistryPath() {
  return path.join(getStorageDir(), 'installed-agents.json');
}

export function loadInstalledRegistry() {
  const regPath = getRegistryPath();
  try {
    if (fs.existsSync(regPath)) {
      const parsed = JSON.parse(fs.readFileSync(regPath, 'utf8'));
      if (Array.isArray(parsed.installations)) return parsed;
    }
  } catch {
    // start fresh on corrupt file
  }
  return { installations: [] };
}

function saveInstalledRegistry(data) {
  const regPath = getRegistryPath();
  fs.mkdirSync(path.dirname(regPath), { recursive: true });
  fs.writeFileSync(regPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export function resolveInstallTargetDir({ agentId, runtimeId, targetDir = null, installRoot = null }) {
  if (targetDir) return path.resolve(targetDir);
  const root = installRoot ? path.resolve(installRoot) : getDefaultInstallRoot();
  return path.join(root, runtimeId, agentId);
}

/**
 * Clones upstream repo from GitHub (or copies from local source path if provided).
 */
function acquireRepositorySource({ agent, targetDir, localSourcePath = null, overwrite = false }) {
  if (fs.existsSync(targetDir)) {
    const entries = fs.readdirSync(targetDir);
    if (entries.length > 0 && !overwrite) {
      throw new Error(
        `Target directory "${targetDir}" already exists and is not empty. Pass overwrite=true or choose another target_dir.`
      );
    }
    if (overwrite) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  }

  fs.mkdirSync(path.dirname(targetDir), { recursive: true });

  if (localSourcePath) {
    const absLocal = path.resolve(localSourcePath);
    if (!fs.existsSync(absLocal)) {
      throw new Error(`localSourcePath not found: ${absLocal}`);
    }
    fs.cpSync(absLocal, targetDir, {
      recursive: true,
      filter: (src) => !src.includes(`${path.sep}.git`) && !src.includes(`${path.sep}node_modules`)
    });
    return { sourceMode: 'local-copy', source: absLocal };
  }

  const cloneUrl = `${agent.repoUrl}.git`;
  const cloneRes = spawnSync('git', ['clone', '--depth', '1', cloneUrl, targetDir], {
    encoding: 'utf8',
    timeout: 120_000
  });

  if (cloneRes.status !== 0) {
    throw new Error(
      `git clone failed for ${cloneUrl}: ${(cloneRes.stderr || cloneRes.stdout || 'unknown error').trim()}`
    );
  }

  return { sourceMode: 'git-clone', source: cloneUrl };
}

/**
 * Installs a single SWA Google Ads Agent into a runtime-isolated directory on the user's machine,
 * adapting its AI model engine & runtime guard for the chosen AI CLI runtime.
 */
export function installAgentForRuntime({
  agentId,
  runtimeId,
  targetDir = null,
  installRoot = null,
  model = null,
  bridgeMode = 'auto',
  runNpmInstall = true,
  overwrite = false,
  existingConfigPath = null,
  registerMcp = false,
  mcpConfigPathOverride = null,
  localSourcePath = null
}) {
  const agent = getAgentById(agentId);
  if (!agent) {
    throw new Error(
      `Unknown agent "${agentId}". Valid agent IDs: ${AGENTS_CATALOG.map((a) => a.id).join(', ')}`
    );
  }

  const runtime = resolveRuntime(runtimeId);
  if (!runtime) {
    throw new Error(`Unsupported runtime "${runtimeId}". Choose one of: antigravity, claude-code, codex, copilot.`);
  }

  const resolvedTargetDir = resolveInstallTargetDir({
    agentId: agent.id,
    runtimeId: runtime.id,
    targetDir,
    installRoot
  });

  // 1. Acquire source files
  const sourceInfo = acquireRepositorySource({
    agent,
    targetDir: resolvedTargetDir,
    localSourcePath,
    overwrite
  });

  // 2. Apply multi-runtime adaptation (LLM provider + runtime guard + native instruction files)
  const manifest = adaptRepositoryForRuntime({
    targetDir: resolvedTargetDir,
    agent,
    runtimeId: runtime.id,
    model,
    bridgeMode
  });

  // 3. Optionally copy existing Google Ads OAuth2 config.json and merge runtime fields
  let configCopied = false;
  if (existingConfigPath) {
    const absCfgSrc = path.resolve(existingConfigPath);
    if (!fs.existsSync(absCfgSrc)) {
      throw new Error(`existing_config_path not found: ${absCfgSrc}`);
    }
    const baseCfg = JSON.parse(fs.readFileSync(absCfgSrc, 'utf8'));
    baseCfg.aiRuntime = runtime.id;
    baseCfg.aiModel = manifest.model;
    baseCfg.aiBridgeMode = bridgeMode;
    fs.writeFileSync(path.join(resolvedTargetDir, 'config.json'), JSON.stringify(baseCfg, null, 2) + '\n', 'utf8');
    configCopied = true;
  }

  // 4. Optionally run npm install
  let npmInstallStatus = 'skipped';
  if (runNpmInstall) {
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const npmRes = spawnSync(npmCmd, ['install', '--no-audit', '--no-fund'], {
      cwd: resolvedTargetDir,
      encoding: 'utf8',
      timeout: 180_000,
      shell: process.platform === 'win32'
    });
    if (npmRes.status !== 0) {
      npmInstallStatus = `failed: ${(npmRes.stderr || npmRes.stdout || '').trim().slice(0, 300)}`;
    } else {
      npmInstallStatus = 'success';
    }
  }

  // 5. Generate (and optionally register) MCP config if this agent exposes an MCP server
  let mcpRegistration = null;
  if (agent.hasMcpServer && agent.mcpServerEntry) {
    const mcpEntryAbs = path.join(resolvedTargetDir, agent.mcpServerEntry);
    const mcpEnv = { SWA_AI_RUNTIME: runtime.id };
    if (agent.id === 'ads-multi-agent-system') {
      mcpEnv.ADS_MAS_CONFIG = path.join(resolvedTargetDir, 'config.json');
    } else if (agent.id === 'ads-automation-kit') {
      mcpEnv.ADS_KIT_CONFIG = path.join(resolvedTargetDir, 'config.json');
    } else if (agent.id === 'swa-google-ads-mcp') {
      mcpEnv.SWA_GOOGLE_ADS_CONFIG = path.join(resolvedTargetDir, 'config.json');
    }

    if (registerMcp) {
      mcpRegistration = registerMcpServerInRuntime({
        runtimeId: runtime.id,
        serverName: `${agent.mcpServerName}-${runtime.id}`,
        serverScriptPath: mcpEntryAbs,
        env: mcpEnv,
        configPathOverride: mcpConfigPathOverride,
        dryRun: false
      });
    } else {
      mcpRegistration = {
        ...buildMcpRegistrationSpec({
          runtimeId: runtime.id,
          serverName: `${agent.mcpServerName}-${runtime.id}`,
          serverScriptPath: mcpEntryAbs,
          env: mcpEnv
        }),
        written: false
      };
    }
  }

  // 6. Persist installation record
  const record = {
    installKey: `${runtime.id}:${agent.id}`,
    agentId: agent.id,
    agentName: agent.name,
    runtime: runtime.id,
    runtimeDisplayName: runtime.displayName,
    aiProvider: runtime.aiProvider,
    model: manifest.model,
    bridgeMode,
    targetDir: resolvedTargetDir,
    sourceMode: sourceInfo.sourceMode,
    npmInstallStatus,
    configCopied,
    adaptedFilesCount: manifest.adaptedFiles.length,
    syntaxVerified: manifest.syntaxChecks.every((c) => c.ok),
    hasMcpServer: agent.hasMcpServer,
    installedAt: new Date().toISOString()
  };

  const reg = loadInstalledRegistry();
  reg.installations = [
    ...reg.installations.filter((i) => i.installKey !== record.installKey),
    record
  ];
  saveInstalledRegistry(reg);

  const entryScript = agent.guardType === 'src-guard' ? 'bin/cli.js' : 'bin/index.js';
  const nextSteps = [
    `cd "${resolvedTargetDir}"`,
    ...(!configCopied ? [`node ${entryScript} setup   # Configure Google Ads API OAuth2 credentials (port 8085)`] : []),
    ...(runtime.id !== 'antigravity'
      ? [
          `Set ${runtime.apiKeyEnvVars[0]} in your environment (or add "${runtime.configKeyField}" in config.json) — or let it auto-bridge via the local "${runtime.cliCommand}" CLI.`
        ]
      : ['Launch inside Google Antigravity CLI ("agy").']),
    `Review ${runtime.projectInstructionFile} and RUNTIME_ADAPTATION_MANIFEST.json for all runtime-specific commands.`
  ];

  return {
    success: true,
    installation: record,
    adaptationManifest: manifest,
    mcpRegistration,
    nextSteps
  };
}

/**
 * Installs multiple (or all 7) SWA Google Ads Agents for a chosen runtime.
 */
export function installSuiteForRuntime({
  agentIds = null,
  runtimeId,
  installRoot = null,
  model = null,
  bridgeMode = 'auto',
  runNpmInstall = true,
  overwrite = false,
  existingConfigPath = null,
  registerMcp = false
}) {
  const ids =
    Array.isArray(agentIds) && agentIds.length > 0
      ? agentIds
      : AGENTS_CATALOG.map((a) => a.id);

  const results = [];
  const errors = [];

  for (const id of ids) {
    try {
      const res = installAgentForRuntime({
        agentId: id,
        runtimeId,
        installRoot,
        model,
        bridgeMode,
        runNpmInstall,
        overwrite,
        existingConfigPath,
        registerMcp
      });
      results.push({
        agentId: res.installation.agentId,
        targetDir: res.installation.targetDir,
        runtime: res.installation.runtime,
        model: res.installation.model,
        npmInstallStatus: res.installation.npmInstallStatus,
        syntaxVerified: res.installation.syntaxVerified
      });
    } catch (err) {
      errors.push({ agentId: id, error: err.message });
    }
  }

  return {
    runtime: runtimeId,
    requestedCount: ids.length,
    installedCount: results.length,
    failedCount: errors.length,
    installed: results,
    errors
  };
}

/**
 * Lists all tracked local installations and checks whether each directory still exists on disk.
 */
export function listInstalledAgents({ runtimeId = null } = {}) {
  const reg = loadInstalledRegistry();
  const rt = runtimeId ? resolveRuntime(runtimeId) : null;
  const items = reg.installations
    .filter((i) => (!rt ? true : i.runtime === rt.id))
    .map((i) => ({
      ...i,
      existsOnDisk: fs.existsSync(i.targetDir),
      hasConfigJson: fs.existsSync(path.join(i.targetDir, 'config.json'))
    }));

  return {
    registryPath: getRegistryPath(),
    totalInstalled: items.length,
    installations: items
  };
}

export function planAgentInstallation({ agentId, runtimeId, targetDir = null, installRoot = null, model = null, bridgeMode = 'auto' }) {
  const agent = getAgentById(agentId);
  if (!agent) {
    throw new Error(`Unknown agent "${agentId}". Valid IDs: ${AGENTS_CATALOG.map((a) => a.id).join(', ')}`);
  }
  const runtime = resolveRuntime(runtimeId);
  if (!runtime) {
    throw new Error(`Unsupported runtime "${runtimeId}". Choose one of: antigravity, claude-code, codex, copilot.`);
  }
  const resolvedTargetDir = resolveInstallTargetDir({
    agentId: agent.id,
    runtimeId: runtime.id,
    targetDir,
    installRoot
  });
  return buildAdaptationPlan({ agent, runtimeId: runtime.id, targetDir: resolvedTargetDir, model, bridgeMode });
}
