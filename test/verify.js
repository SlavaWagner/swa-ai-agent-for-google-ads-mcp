import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL, fileURLToPath } from 'url';
import { spawn, spawnSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'swa-hub-mcp-test-'));
process.env.SWA_HUB_STORAGE_DIR = path.join(TMP_DIR, 'hub-storage');
process.env.SWA_AGENTS_DIR = path.join(TMP_DIR, 'agents-root');

import { AGENTS_CATALOG, ELEVEN_GOOGLE_ADS_STRATEGIES, getAgentById } from '../src/catalog/agentsCatalog.js';
import { TARGET_RUNTIMES, resolveRuntime, detectLocalRuntimes } from '../src/catalog/runtimes.js';
import { answerAdvisorQuestion, compareAgents } from '../src/chat/advisorEngine.js';
import {
  installAgentForRuntime,
  listInstalledAgents,
  planAgentInstallation
} from '../src/installer/agentInstaller.js';
import { registerMcpServerInRuntime } from '../src/installer/mcpConfigManager.js';
import { TOOL_NAMES } from '../src/mcp/server.js';
import { listSops, getSopDetails, chatWithSops } from '../src/sops/sopEngine.js';
import { listOffers, matchNeedsToOffers, negotiateOffer } from '../src/offers/negotiationEngine.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ✔ ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`  ✖ FAIL: ${name}\n    ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    console.log(`  ✔ ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`  ✖ FAIL: ${name}\n    ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}

console.log('\n=== swa-ai-agent-for-google-ads-mcp Verification Suite ===\n');

// 1. Catalog completeness (all 7 repositories + 11 strategies)
test('1. Catalog registers all 7 SWA Google Ads Agent repositories and 11 SOP strategies', () => {
  const expectedIds = [
    'ai-ads-pipeline',
    'agent-swarms-predictive-asset-testing',
    'winning-ads-agent-for-google-ads',
    'ads-automation-kit',
    'swa-google-ads-mcp',
    'ads-multi-agent-system',
    'advanced-google-ads-audit'
  ];
  assert.strictEqual(AGENTS_CATALOG.length, 7);
  for (const id of expectedIds) {
    const a = getAgentById(id);
    assert.ok(a, `Missing expected catalog agent: ${id}`);
    assert.strictEqual(a.repoUrl, `https://github.com/SlavaWagner/${id}`);
    assert.strictEqual(getAgentById(a.repoUrl).id, id);
    assert.ok(a.visualization && a.visualization.imageUrl.includes(`/SlavaWagner/${id}/main/docs/images/system-circuit.png`), `Missing visualization.imageUrl for ${id}`);
    assert.ok(a.visualization.svgUrl.includes(`/SlavaWagner/${id}/main/docs/images/system-circuit.svg`), `Missing visualization.svgUrl for ${id}`);
    assert.ok(a.visualization.markdownEmbed.startsWith('!['), `Missing visualization.markdownEmbed for ${id}`);
  }
  assert.strictEqual(ELEVEN_GOOGLE_ADS_STRATEGIES.length, 11);
});

// 2. All 4 target runtimes & aliases
test('2. All 4 AI CLI runtimes (antigravity, claude-code, codex, copilot) resolve cleanly', () => {
  assert.deepStrictEqual(Object.keys(TARGET_RUNTIMES).sort(), ['antigravity', 'claude-code', 'codex', 'copilot']);
  assert.strictEqual(resolveRuntime('agy').id, 'antigravity');
  assert.strictEqual(resolveRuntime('claude').id, 'claude-code');
  assert.strictEqual(resolveRuntime('codex-cli').id, 'codex');
  assert.strictEqual(resolveRuntime('github-copilot').id, 'copilot');
  const detected = detectLocalRuntimes({});
  assert.strictEqual(detected.length, 4);
});

// 3. Conversational Advisor & Comparison Matrix
test('3. Chat Advisor answers agent, 11-SOP, OAuth2, safety, and multi-runtime questions accurately', () => {
  const swarmAns = answerAdvisorQuestion('How does the 5-persona Walter swarm test ads before launch?', {
    preferredRuntime: 'claude-code'
  });
  assert.strictEqual(swarmAns.recommendedAgents[0].id, 'agent-swarms-predictive-asset-testing');
  assert.ok(swarmAns.visualizationDirective && /2D/i.test(swarmAns.visualizationDirective));
  assert.ok(swarmAns.recommendedAgents[0].visualization?.markdownEmbed);
  assert.ok(swarmAns.answerSections.some((s) => /Multi-Runtime/i.test(s.topic)));

  const winAns = answerAdvisorQuestion('Which agent recombines 1000 assets into Super Ads?');
  assert.strictEqual(winAns.recommendedAgents[0].id, 'winning-ads-agent-for-google-ads');

  const auditAns = answerAdvisorQuestion('Tell me about the 11 strategies SOP audit and OAuth2 port 8085 safety guardrails');
  assert.strictEqual(auditAns.recommendedAgents[0].id, 'advanced-google-ads-audit');
  assert.ok(auditAns.answerSections.some((s) => /Strategies/i.test(s.topic)));
  assert.ok(auditAns.answerSections.some((s) => /OAuth2/i.test(s.topic)));
  assert.ok(auditAns.answerSections.some((s) => /Safety/i.test(s.topic)));

  const cmp = compareAgents();
  assert.strictEqual(cmp.totalCompared, 7);
  assert.ok(cmp.visualizationDirective && /2D/i.test(cmp.visualizationDirective));
  assert.ok(cmp.comparisonMatrix.every((row) => Boolean(row.visualization?.imageUrl)));
});

// 4. Dry-run installation planner across all 4 runtimes
test('4. Installation planner produces accurate dry-run adaptation plans for all 4 runtimes', () => {
  const claudePlan = planAgentInstallation({ agentId: 'ai-ads-pipeline', runtimeId: 'claude-code' });
  assert.strictEqual(claudePlan.adaptationMode, 'adapted-provider-and-guard');
  assert.ok(claudePlan.plannedChanges.some((c) => c.file === 'src/swaRuntimeProvider.js'));
  assert.ok(claudePlan.plannedChanges.some((c) => c.file === 'CLAUDE.md'));

  const agyPlan = planAgentInstallation({ agentId: 'ai-ads-pipeline', runtimeId: 'antigravity' });
  assert.strictEqual(agyPlan.adaptationMode, 'native');
  assert.ok(agyPlan.plannedChanges.some((c) => c.action === 'preserve-native'));
});

// 5. Real Family A multi-runtime adaptation for Claude Code (positional src/gemini.js + inline bin/index.js guard)
await asyncTest('5. Family A repo adapts cleanly for Claude Code CLI with syntax & runtime guard verification', async () => {
  const mockFamilyA = path.join(TMP_DIR, 'mock-family-a');
  fs.mkdirSync(path.join(mockFamilyA, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(mockFamilyA, 'src'), { recursive: true });
  fs.writeFileSync(path.join(mockFamilyA, 'package.json'), JSON.stringify({ name: 'ai-ads-pipeline-cli', type: 'module' }));
  fs.writeFileSync(path.join(mockFamilyA, 'config.example.json'), JSON.stringify({ customerId: '', geminiApiKey: 'antigravity' }));
  fs.writeFileSync(
    path.join(mockFamilyA, 'src', 'gemini.js'),
    `export async function generateText(apiKey, systemPrompt, userPrompt, modelName = 'antigravity', jsonMode = false) { return 'orig'; }\n`
  );
  fs.writeFileSync(
    path.join(mockFamilyA, 'bin', 'index.js'),
    `#!/usr/bin/env node
function isRunningInsideAntigravity() {
  if (process.argv.includes('--force') || process.argv.includes('--inside-agy')) return true;
  return Boolean(process.env.ANTIGRAVITY_PROJECT_ID || process.env.AGY);
}
if (!isRunningInsideAntigravity()) {
  console.log('PREREQUISITE REQUIRED');
  process.exit(0);
}
console.log('CLAUDE_EDITION_OK');
`
  );

  const installRes = installAgentForRuntime({
    agentId: 'ai-ads-pipeline',
    runtimeId: 'claude-code',
    localSourcePath: mockFamilyA,
    runNpmInstall: false,
    overwrite: true
  });

  assert.strictEqual(installRes.success, true);
  assert.strictEqual(installRes.installation.syntaxVerified, true);
  const tdir = installRes.installation.targetDir;
  assert.ok(fs.existsSync(path.join(tdir, 'src', 'swaRuntimeProvider.js')));
  assert.ok(fs.existsSync(path.join(tdir, 'src', 'gemini.antigravity.bak.js')));
  assert.ok(fs.existsSync(path.join(tdir, 'bin', 'index.antigravity.bak.js')));
  assert.ok(fs.existsSync(path.join(tdir, 'CLAUDE.md')));
  assert.ok(fs.existsSync(path.join(tdir, '.claude', 'commands', 'swa-run.md')));
  assert.ok(fs.existsSync(path.join(tdir, 'RUNTIME_ADAPTATION_MANIFEST.json')));

  // Verify adapted bin/index.js runs WITHOUT Antigravity env vars!
  const run = spawnSync(process.execPath, [path.join(tdir, 'bin', 'index.js')], {
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
    encoding: 'utf8'
  });
  assert.strictEqual(run.status, 0);
  assert.match(run.stdout, /CLAUDE_EDITION_OK/);

  // Verify adapted src/gemini.js loads as valid ESM and exports generateText
  const mod = await import(pathToFileURL(path.join(tdir, 'src', 'gemini.js')).href);
  assert.strictEqual(typeof mod.generateText, 'function');
});

// 6. Real Family B multi-runtime adaptation for Codex CLI & GitHub Copilot CLI + TOML/JSON MCP registration
await asyncTest('6. Family B repo adapts cleanly for Codex CLI (TOML) & Copilot CLI (JSON) and preserves Antigravity native mode', async () => {
  const mockFamilyB = path.join(TMP_DIR, 'mock-family-b');
  fs.mkdirSync(path.join(mockFamilyB, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(mockFamilyB, 'src'), { recursive: true });
  fs.writeFileSync(path.join(mockFamilyB, 'package.json'), JSON.stringify({ name: 'ads-multi-agent-system', type: 'module' }));
  fs.writeFileSync(path.join(mockFamilyB, 'config.example.json'), JSON.stringify({ customerId: '', geminiApiKey: 'antigravity' }));
  fs.writeFileSync(
    path.join(mockFamilyB, 'src', 'gemini.js'),
    `export function hasGeminiKey(k) { return Boolean(k); }\nexport async function generateText({ systemPrompt, userPrompt }) { return 'orig'; }\n`
  );
  fs.writeFileSync(
    path.join(mockFamilyB, 'src', 'guard.js'),
    `export function isRunningInsideAntigravity() { return false; }\nexport function showAgyPrerequisiteWarning() {}\nexport function enforceAntigravityRuntime() {}\n`
  );
  fs.writeFileSync(path.join(mockFamilyB, 'bin', 'mcp-server.js'), `#!/usr/bin/env node\nconsole.log('mcp');\n`);

  const codexTomlPath = path.join(TMP_DIR, 'codex-config.toml');
  const codexRes = installAgentForRuntime({
    agentId: 'ads-multi-agent-system',
    runtimeId: 'codex',
    localSourcePath: mockFamilyB,
    runNpmInstall: false,
    registerMcp: true,
    mcpConfigPathOverride: codexTomlPath,
    overwrite: true
  });

  assert.strictEqual(codexRes.installation.syntaxVerified, true);
  assert.ok(fs.existsSync(path.join(codexRes.installation.targetDir, 'AGENTS.md')));
  assert.ok(fs.existsSync(path.join(codexRes.installation.targetDir, 'codex-mcp-config.toml')));
  assert.ok(fs.existsSync(codexTomlPath));
  const tomlBody = fs.readFileSync(codexTomlPath, 'utf8');
  assert.match(tomlBody, /\[mcp_servers\."ads-multi-agent-system-codex"\]/);

  // Dynamically verify adapted Family B src/gemini.js exports both hasGeminiKey & generateText
  const bGemini = await import(pathToFileURL(path.join(codexRes.installation.targetDir, 'src', 'gemini.js')).href);
  assert.strictEqual(typeof bGemini.hasGeminiKey, 'function');
  assert.strictEqual(typeof bGemini.generateText, 'function');
  // Non-interactive call with no key returns null cleanly
  const noKeyRes = await bGemini.generateText({
    systemPrompt: 'sys',
    userPrompt: 'usr',
    allowInteractiveBridge: false
  });
  assert.ok(noKeyRes === null || typeof noKeyRes === 'string');

  // Copilot CLI adaptation
  const copilotJsonPath = path.join(TMP_DIR, 'copilot-mcp-config.json');
  const copilotRes = installAgentForRuntime({
    agentId: 'ads-multi-agent-system',
    runtimeId: 'copilot',
    localSourcePath: mockFamilyB,
    runNpmInstall: false,
    registerMcp: true,
    mcpConfigPathOverride: copilotJsonPath,
    overwrite: true
  });
  assert.ok(fs.existsSync(path.join(copilotRes.installation.targetDir, '.github', 'copilot-instructions.md')));
  const copilotCfg = JSON.parse(fs.readFileSync(copilotJsonPath, 'utf8'));
  assert.ok(copilotCfg.mcpServers['ads-multi-agent-system-copilot']);
  assert.strictEqual(copilotCfg.mcpServers['ads-multi-agent-system-copilot'].type, 'local');

  // Native Antigravity mode must leave src/gemini.js untouched
  const agyRes = installAgentForRuntime({
    agentId: 'ads-multi-agent-system',
    runtimeId: 'antigravity',
    localSourcePath: mockFamilyB,
    runNpmInstall: false,
    overwrite: true
  });
  assert.ok(!fs.existsSync(path.join(agyRes.installation.targetDir, 'src', 'swaRuntimeProvider.js')));
  assert.match(fs.readFileSync(path.join(agyRes.installation.targetDir, 'src', 'gemini.js'), 'utf8'), /return 'orig'/);

  // Registry tracks all 4 isolated installations cleanly
  const installed = listInstalledAgents();
  assert.strictEqual(installed.totalInstalled, 4);
});

// 7. MCP Config Registration dry-run & idempotent TOML merge
test('7. MCP config manager generates valid JSON & idempotent TOML entries for all 4 runtimes', () => {
  const tomlFile = path.join(TMP_DIR, 'idempotent.toml');
  registerMcpServerInRuntime({
    runtimeId: 'codex',
    serverName: 'swa-ai-agent-for-google-ads-mcp',
    serverScriptPath: path.join(ROOT, 'bin', 'mcp-server.js'),
    configPathOverride: tomlFile,
    dryRun: false
  });
  registerMcpServerInRuntime({
    runtimeId: 'codex',
    serverName: 'swa-ai-agent-for-google-ads-mcp',
    serverScriptPath: path.join(ROOT, 'bin', 'mcp-server.js'),
    configPathOverride: tomlFile,
    dryRun: false
  });
  const occurrences = (fs.readFileSync(tomlFile, 'utf8').match(/\[mcp_servers\."swa-ai-agent-for-google-ads-mcp"\]/g) || []).length;
  assert.strictEqual(occurrences, 1, 'TOML registration should be idempotent');
});

// 8. Live Stdio MCP Server JSON-RPC handshake: 10 tools + 3 resources + 2 prompts + live tool call
await asyncTest('8. Live Stdio MCP Server JSON-RPC lists all 10 tools, 3 resources, 2 prompts and executes tool calls', async () => {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, 'bin', 'mcp-server.js')], {
      env: { ...process.env, SWA_HUB_STORAGE_DIR: process.env.SWA_HUB_STORAGE_DIR },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let stdoutBuf = '';
    const responses = new Map();
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('MCP server timed out during JSON-RPC handshake'));
    }, 10_000);

    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString();
      const lines = stdoutBuf.split('\n');
      stdoutBuf = lines.pop() || '';
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith('{')) continue;
        try {
          const msg = JSON.parse(t);
          if (msg.id !== undefined) responses.set(msg.id, msg);
        } catch {
          // ignore partial
        }
      }

      if (responses.has(1) && responses.has(2) && responses.has(3) && responses.has(4) && responses.has(5)) {
        try {
          clearTimeout(timer);
          const initRes = responses.get(1).result;
          assert.ok(initRes.instructions && /2D/i.test(initRes.instructions), 'Missing MCP initialize instructions for 2D visuals');
          const tools = responses.get(2).result.tools;
          assert.strictEqual(tools.length, TOOL_NAMES.length);
          assert.strictEqual(tools.length, 17);
          for (const tn of TOOL_NAMES) {
            assert.ok(tools.some((x) => x.name === tn), `Missing MCP tool ${tn}`);
          }
          assert.strictEqual(responses.get(3).result.resources.length, 5);
          assert.strictEqual(responses.get(4).result.prompts.length, 4);

          const advisorPayload = JSON.parse(responses.get(5).result.content[0].text);
          assert.strictEqual(advisorPayload.recommendedAgents[0].id, 'ads-multi-agent-system');
          assert.ok(advisorPayload.recommendedAgents[0].visualization?.imageUrl);
          child.kill();
          resolve();
        } catch (err) {
          child.kill();
          reject(err);
        }
      }
    });

    child.stdin.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'verify-suite', version: '1.0' } }
      }) + '\n'
    );
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'resources/list', params: {} }) + '\n');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'prompts/list', params: {} }) + '\n');
    child.stdin.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'swa_chat_advisor',
          arguments: {
            question: 'Which agent is the all-in-one control plane with vector memory and tiered autonomy?',
            preferred_runtime: 'claude-code'
          }
        }
      }) + '\n'
    );
  });
});

// 9. CLI smoke tests
test('9. CLI commands (agents, runtimes, chat, register --dry-run) execute cleanly', () => {
  const r1 = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'cli.js'), 'agents', '--json'], { encoding: 'utf8' });
  assert.strictEqual(r1.status, 0);
  assert.strictEqual(JSON.parse(r1.stdout).length, 7);

  const r2 = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'cli.js'), 'register', '--runtime', 'claude-code', '--dry-run'], {
    encoding: 'utf8'
  });
  assert.strictEqual(r2.status, 0);
  assert.match(r2.stdout, /swa-ai-agent-for-google-ads-mcp/);
});

// 10. Live Cloud Run Streamable HTTP MCP Server test (GET /health, GET /, POST /mcp JSON-RPC + remote-bundle)
await asyncTest('10. Live Cloud Run Streamable HTTP server handles /health, /, tools/list, and remote-bundle install', async () => {
  const testPort = 18080 + Math.floor(Math.random() * 1000);
  const child = spawn(process.execPath, [path.join(ROOT, 'bin', 'http-server.js')], {
    env: { ...process.env, PORT: String(testPort), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const baseUrl = `http://127.0.0.1:${testPort}`;
  try {
    // Wait until server prints listening message
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('HTTP server failed to start within 5s')), 5000);
      child.stdout.on('data', (d) => {
        if (d.toString().includes('Streamable HTTP MCP listening')) {
          clearTimeout(timer);
          resolve();
        }
      });
      child.stderr.on('data', (d) => {
        // capture errors if any
        if (d.toString().includes('Error')) {
          clearTimeout(timer);
          reject(new Error(d.toString()));
        }
      });
    });

    const healthRes = await fetch(`${baseUrl}/health`);
    assert.strictEqual(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.strictEqual(healthJson.status, 'ok');
    assert.strictEqual(healthJson.toolsRegistered, 17);
    assert.strictEqual(healthJson.offersLoaded, 7);
    assert.strictEqual(healthJson.googleAdsStrategiesLoaded, 11);

    const rootRes = await fetch(`${baseUrl}/`);
    assert.strictEqual(rootRes.status, 200);
    const rootJson = await rootRes.json();
    assert.strictEqual(rootJson.mcpEndpoint, `${baseUrl}/mcp`);
    assert.ok(rootJson.supportedAgents.every((a) => Boolean(a.visualization?.imageUrl)));

    const mcpHeaders = {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream'
    };

    const initHttpRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 100,
        method: 'initialize',
        params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'verify-http', version: '1.0' } }
      })
    });
    assert.strictEqual(initHttpRes.status, 200);
    const initHttpJson = await initHttpRes.json();
    assert.ok(initHttpJson.result.instructions && /2D/i.test(initHttpJson.result.instructions));

    const listRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
    });
    assert.strictEqual(listRes.status, 200);
    const listJson = await listRes.json();
    assert.strictEqual(listJson.result.tools.length, 17);

    const visualAllRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 101,
        method: 'tools/call',
        params: {
          name: 'swa_get_agent_visual',
          arguments: { agent_id: 'all', format: 'markdown' }
        }
      })
    });
    assert.strictEqual(visualAllRes.status, 200);
    const visualAllRpc = await visualAllRes.json();
    const visualAllPayload = JSON.parse(visualAllRpc.result.content[0].text);
    assert.strictEqual(visualAllPayload.totalVisuals, 7);
    assert.ok(visualAllPayload.visuals.every((v) => Boolean(v.visualization?.markdownEmbed)));

    const installRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'swa_install_agent',
          arguments: { agent_id: 'ai-ads-pipeline', runtime: 'claude-code' }
        }
      })
    });
    assert.strictEqual(installRes.status, 200);
    const installRpc = await installRes.json();
    const bundle = JSON.parse(installRpc.result.content[0].text);
    assert.strictEqual(bundle.executionMode, 'remote-bundle');
    assert.strictEqual(bundle.runtime, 'claude-code');
    assert.ok(bundle.filesToWrite.some((f) => f.relativePath === 'src/swaRuntimeProvider.js'));
    assert.ok(bundle.filesToWrite.some((f) => f.relativePath === 'src/gemini.js'));
    assert.ok(bundle.filesToWrite.some((f) => f.relativePath === 'CLAUDE.md'));

    // Verify remote swa_list_runtimes returns pure static catalog (no local CLI detection / homedir leak)
    const runtimesRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: mcpHeaders,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'swa_list_runtimes', arguments: {} }
      })
    });
    assert.strictEqual(runtimesRes.status, 200);
    const runtimesRpc = await runtimesRes.json();
    const runtimesPayload = JSON.parse(runtimesRpc.result.content[0].text);
    assert.strictEqual(runtimesPayload.executionMode, 'remote');
    assert.strictEqual(runtimesPayload.runtimes.length, 4);
    for (const rt of runtimesPayload.runtimes) {
      assert.strictEqual(rt.detected.cliInstalled, null);
      assert.strictEqual(rt.detected.remoteMode, true);
      assert.ok(rt.globalMcpConfigPath.startsWith('~/'), `Expected portable ~ path, got ${rt.globalMcpConfigPath}`);
    }
  } finally {
    child.kill();
  }
});

// 11. HTTP Security Hardening: Security headers, strict Content-Type, 64 KB limit, and XFF IP rate limiting
await asyncTest('11. HTTP server enforces security headers, strict Content-Type, 64 KB limit, and XFF rate limiting', async () => {
  const testPort = 19080 + Math.floor(Math.random() * 1000);
  const child = spawn(process.execPath, [path.join(ROOT, 'bin', 'http-server.js')], {
    env: { ...process.env, PORT: String(testPort), HOST: '127.0.0.1', RATE_LIMIT_MAX: '3', RATE_LIMIT_WINDOW_MS: '60000' },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const baseUrl = `http://127.0.0.1:${testPort}`;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('HTTP server failed to start within 5s')), 5000);
      child.stdout.on('data', (d) => {
        if (d.toString().includes('Streamable HTTP MCP listening')) {
          clearTimeout(timer);
          resolve();
        }
      });
    });

    // Security headers on /health
    const hRes = await fetch(`${baseUrl}/health`);
    assert.strictEqual(hRes.status, 200);
    assert.strictEqual(hRes.headers.get('x-content-type-options'), 'nosniff');
    assert.strictEqual(hRes.headers.get('x-frame-options'), 'DENY');
    assert.strictEqual(hRes.headers.get('referrer-policy'), 'no-referrer');
    assert.match(hRes.headers.get('content-security-policy') || '', /default-src 'none'/);

    // Strict Content-Type rejection (415)
    const badCtRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'text/plain',
        'x-forwarded-for': '203.0.113.1'
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
    });
    assert.strictEqual(badCtRes.status, 415);

    // 64 KB body limit rejection (413)
    const oversizedRes = await fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'x-forwarded-for': '203.0.113.2'
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: { pad: 'x'.repeat(70 * 1024) } })
    });
    assert.strictEqual(oversizedRes.status, 413);

    // Rate limiting with XFF anti-spoofing (same rightmost IP across 4 requests -> 4th is 429)
    for (let i = 1; i <= 3; i++) {
      const r = await fetch(`${baseUrl}/`, {
        headers: { 'x-forwarded-for': `10.0.0.${i}, 203.0.113.9` }
      });
      assert.strictEqual(r.status, 200, `Request ${i} should pass`);
    }
    const blocked = await fetch(`${baseUrl}/`, {
      headers: { 'x-forwarded-for': '10.0.0.99, 203.0.113.9' }
    });
    assert.strictEqual(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) >= 1);
    const blockedText = await blocked.text();
    assert.strictEqual(blockedText, '{"error":"Too Many Requests"}');

    // Different client IP still allowed
    const otherIp = await fetch(`${baseUrl}/`, {
      headers: { 'x-forwarded-for': '203.0.113.10' }
    });
    assert.strictEqual(otherIp.status, 200);
  } finally {
    child.kill();
  }
});

// 12. SOP Portfolio & Google Ads Strategy Chat Module
test('12. SOP Chat module loads all 12 ClickUp Portfolio SOP suites + 11 Google Ads strategies and answers queries', () => {
  const all = listSops();
  assert.strictEqual(all.totalGoogleAdsStrategies, 11);
  assert.strictEqual(all.totalClickUpSuites, 12);
  assert.ok(all.totalClickUpTasks >= 100);

  const stratDetail = getSopDetails({ sopId: '01-conversion-value-hierarchy' });
  assert.strictEqual(stratDetail.matchType, 'google-ads-strategy-skill');
  assert.ok(stratDetail.sop.content.includes('Hockey-Stick'));

  const taskDetail = getSopDetails({ sopId: 'GA-01' });
  assert.strictEqual(taskDetail.matchType, 'clickup-sop-task');
  assert.ok(taskDetail.tasks.length >= 1);

  const chat = chatWithSops('Wie funktioniert die Hockey-Stick Conversion-Wert-Hierarchie und Ziel-ROAS?', { language: 'DE' });
  assert.ok(chat.matchedGoogleAdsStrategies.length >= 1);
  assert.strictEqual(chat.matchedGoogleAdsStrategies[0].id, '01-conversion-value-hierarchy');
  assert.ok(chat.matchedPortfolioSopTasks.length >= 1);
});

// 13. Agent-to-Agent Offer Matching & Negotiation Module (All 7 Word Offers)
test('13. Offer Matching & Negotiation module covers all 7 SWA Offers, matches needs & negotiates phased proposals', () => {
  const catalog = listOffers();
  assert.strictEqual(catalog.totalOffers, 7);

  // Refinancing match for long sales cycle / cashflow pain
  const refMatch = matchNeedsToOffers({
    prospectBrief: 'Wir haben einen 9-monatigen Hochpreis Sales Cycle und Cashflow-Vorfinanzierung ist unser größtes Problem.',
    salesCycleMonths: 9,
    monthlyAdBudgetEur: 10000
  });
  assert.strictEqual(refMatch.topMatches[0].offerId, '02-refinancing-offers-ads');
  assert.ok(refMatch.topMatches[0].fitScorePercent >= 70);

  // AI Agent Consulting match for inhouse/agency team
  const aiMatch = matchNeedsToOffers({
    prospectBrief: 'Wir sind eine Performance-Agentur und wollen eigene Google Ads AI Agents & MCP Server aufbauen.',
    teamSetup: 'agency',
    wantsAiInfrastructure: true,
    monthlyServiceBudgetEur: 500
  });
  assert.strictEqual(aiMatch.topMatches[0].offerId, '07-google-ads-ai-agent-consulting');

  // Negotiation with budget cap & objection handling
  const neg = negotiateOffer({
    offerIds: ['02-refinancing-offers-ads'],
    targetMonthlyBudgetEur: 900,
    objections: ['zu teuer', 'keine langfristige Vertragsbindung'],
    clientAgentSummary: 'Kunde hat aktuell max. 900 EUR netto/Monat Dienstleistungsbudget.'
  });
  assert.strictEqual(neg.negotiationStatus, 'COUNTER_PROPOSAL_PHASED_ENTRY');
  assert.ok(neg.concessionsAndFlexOptions.length >= 1);
  assert.ok(neg.objectionResolutions.length >= 2);
  assert.ok(neg.draftProposalMarkdown.includes('monatlich kündbar'));
});

try {
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
} catch {
  // ignore Windows temp lock
}

console.log(`\nTotal Passed: ${passed} / 13\n`);
if (process.exitCode && process.exitCode !== 0) {
  process.exit(process.exitCode);
}
