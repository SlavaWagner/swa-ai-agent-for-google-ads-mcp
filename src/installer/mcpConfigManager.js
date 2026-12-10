import fs from 'fs';
import path from 'path';
import { resolveRuntime } from '../catalog/runtimes.js';

function escapeTomlString(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Builds the exact MCP server registration payload (JSON object or TOML block)
 * for any of the 4 supported AI CLI runtimes: antigravity, claude-code, codex, copilot.
 */
export function buildMcpRegistrationSpec({
  runtimeId,
  serverName,
  serverScriptPath,
  env = {}
}) {
  const rt = resolveRuntime(runtimeId);
  if (!rt) {
    throw new Error(`Unsupported runtime "${runtimeId}". Choose one of: antigravity, claude-code, codex, copilot.`);
  }

  const absEntry = path.resolve(serverScriptPath);
  const baseEnv = { ...env };
  if (rt.id === 'antigravity') {
    baseEnv.AGY_SESSION = '1';
  }
  baseEnv.SWA_AI_RUNTIME = rt.id;

  const globalConfigPath = rt.getGlobalMcpConfigPath();

  if (rt.mcpConfigFormat === 'toml-mcp_servers') {
    const envEntries = Object.entries(baseEnv)
      .map(([k, v]) => `${k} = "${escapeTomlString(v)}"`)
      .join(', ');
    const tomlBlock = [
      `[mcp_servers."${escapeTomlString(serverName)}"]`,
      `command = "node"`,
      `args = ["${escapeTomlString(absEntry)}"]`,
      ...(envEntries ? [`env = { ${envEntries} }`] : [])
    ].join('\n');

    return {
      runtime: rt.id,
      displayName: rt.displayName,
      format: 'toml',
      globalConfigPath,
      serverName,
      snippet: tomlBlock
    };
  }

  const entryObj = {
    command: 'node',
    args: [absEntry],
    env: baseEnv
  };

  if (rt.id === 'copilot') {
    entryObj.type = 'local';
    entryObj.tools = ['*'];
  }

  const jsonSnippet = {
    mcpServers: {
      [serverName]: entryObj
    }
  };

  return {
    runtime: rt.id,
    displayName: rt.displayName,
    format: 'json',
    globalConfigPath,
    projectConfigFile: rt.projectMcpConfigFile || null,
    serverName,
    entry: entryObj,
    snippet: JSON.stringify(jsonSnippet, null, 2)
  };
}

/**
 * Builds remote Streamable HTTP MCP registration instructions (e.g. Google Cloud Run URL)
 * for all 4 supported AI CLI runtimes: antigravity, claude-code, codex, copilot.
 */
export function buildRemoteMcpRegistrationSpec({
  runtimeId,
  serverName = 'swa-ai-agent-for-google-ads-mcp',
  remoteUrl
}) {
  const rt = resolveRuntime(runtimeId);
  if (!rt) {
    throw new Error(`Unsupported runtime "${runtimeId}". Choose one of: antigravity, claude-code, codex, copilot.`);
  }

  const mcpEndpoint = remoteUrl.endsWith('/mcp') ? remoteUrl : `${remoteUrl.replace(/\/+$/, '')}/mcp`;
  const globalConfigPath = rt.getGlobalMcpConfigPath();

  if (rt.id === 'codex') {
    const snippet = [
      `[mcp_servers."${escapeTomlString(serverName)}"]`,
      `url = "${escapeTomlString(mcpEndpoint)}"`
    ].join('\n');
    return {
      runtime: rt.id,
      displayName: rt.displayName,
      transport: 'streamable-http',
      format: 'toml',
      globalConfigPath,
      mcpEndpoint,
      cliQuickAddCommand: `codex mcp add ${serverName} --url "${mcpEndpoint}"`,
      snippet
    };
  }

  if (rt.id === 'claude-code') {
    const snippet = JSON.stringify(
      {
        mcpServers: {
          [serverName]: {
            type: 'http',
            url: mcpEndpoint
          }
        }
      },
      null,
      2
    );
    return {
      runtime: rt.id,
      displayName: rt.displayName,
      transport: 'streamable-http',
      format: 'json',
      globalConfigPath,
      mcpEndpoint,
      cliQuickAddCommand: `claude mcp add --transport http ${serverName} "${mcpEndpoint}"`,
      snippet
    };
  }

  if (rt.id === 'copilot') {
    const snippet = JSON.stringify(
      {
        mcpServers: {
          [serverName]: {
            type: 'http',
            url: mcpEndpoint,
            tools: ['*']
          }
        }
      },
      null,
      2
    );
    return {
      runtime: rt.id,
      displayName: rt.displayName,
      transport: 'streamable-http',
      format: 'json',
      globalConfigPath,
      mcpEndpoint,
      snippet
    };
  }

  // Google Antigravity CLI
  const snippet = JSON.stringify(
    {
      mcpServers: {
        [serverName]: {
          serverUrl: mcpEndpoint
        }
      }
    },
    null,
    2
  );
  return {
    runtime: rt.id,
    displayName: rt.displayName,
    transport: 'streamable-http',
    format: 'json',
    globalConfigPath,
    mcpEndpoint,
    snippet
  };
}

/**
 * Safely merges a server registration into the runtime's MCP config file (JSON or TOML),
 * or returns a dry-run preview without modifying disk.
 */
export function registerMcpServerInRuntime({
  runtimeId,
  serverName,
  serverScriptPath,
  env = {},
  configPathOverride = null,
  dryRun = false
}) {
  const spec = buildMcpRegistrationSpec({ runtimeId, serverName, serverScriptPath, env });
  const targetPath = configPathOverride ? path.resolve(configPathOverride) : spec.globalConfigPath;

  if (spec.format === 'toml') {
    let existing = fs.existsSync(targetPath) ? fs.readFileSync(targetPath, 'utf8') : '';
    const sectionHeader = `[mcp_servers."${escapeTomlString(serverName)}"]`;
    const altHeader = `[mcp_servers.${serverName}]`;

    // Remove previous block for the same serverName if present
    const lines = existing.split(/\r?\n/);
    const kept = [];
    let skipping = false;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed === sectionHeader || trimmed === altHeader) {
        skipping = true;
        continue;
      }
      if (skipping && trimmed.startsWith('[')) {
        skipping = false;
      }
      if (!skipping) kept.push(line);
    }

    const cleaned = kept.join('\n').trimEnd();
    const nextContent = (cleaned ? `${cleaned}\n\n` : '') + spec.snippet + '\n';

    if (!dryRun) {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, nextContent, 'utf8');
    }

    return {
      ...spec,
      targetPath,
      written: !dryRun,
      dryRun
    };
  }

  let current = {};
  if (fs.existsSync(targetPath)) {
    const raw = fs.readFileSync(targetPath, 'utf8').trim();
    if (raw) {
      current = JSON.parse(raw);
    }
  }

  const nextJson = {
    ...current,
    mcpServers: {
      ...(current.mcpServers || {}),
      [serverName]: spec.entry
    }
  };

  if (!dryRun) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, JSON.stringify(nextJson, null, 2) + '\n', 'utf8');
  }

  return {
    ...spec,
    targetPath,
    written: !dryRun,
    dryRun
  };
}
