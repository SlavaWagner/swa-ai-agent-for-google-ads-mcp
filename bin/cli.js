#!/usr/bin/env node

import path from 'path';
import { Command } from 'commander';
import chalk from 'chalk';
import { select, input, confirm } from '@inquirer/prompts';
import { AGENTS_CATALOG, getAgentById } from '../src/catalog/agentsCatalog.js';
import { TARGET_RUNTIMES, detectLocalRuntimes, resolveRuntime } from '../src/catalog/runtimes.js';
import { answerAdvisorQuestion, compareAgents } from '../src/chat/advisorEngine.js';
import {
  HUB_ROOT,
  installAgentForRuntime,
  installSuiteForRuntime,
  listInstalledAgents,
  planAgentInstallation
} from '../src/installer/agentInstaller.js';
import { registerMcpServerInRuntime } from '../src/installer/mcpConfigManager.js';

async function interactiveMenu() {
  while (true) {
    const installed = listInstalledAgents();
    console.log(chalk.bold.cyan('\n+============================================================================+'));
    console.log(chalk.bold.cyan('|   SWA AI AGENT FOR GOOGLE ADS MCP — Multi-Runtime Hub & Installer          |'));
    console.log(chalk.bold.cyan('+============================================================================+'));
    console.log(
      chalk.gray(
        `  Catalog: ${AGENTS_CATALOG.length} SWA Google Ads Agents | Runtimes: Antigravity, Claude Code, Codex, Copilot | Installed: ${installed.totalInstalled}\n`
      )
    );

    const action = await select({
      message: 'Select an action:',
      choices: [
        { name: '1) Chat with SWA Google Ads Agent Advisor', value: 'chat' },
        { name: '2) Single-Prompt Install & Adapt an Agent for Your AI CLI', value: 'install' },
        { name: '3) Register THIS Hub MCP Server into Antigravity / Claude Code / Codex / Copilot', value: 'register' },
        { name: '4) Browse All 7 SWA Google Ads Agents & Compare', value: 'browse' },
        { name: '5) View Locally Installed Editions', value: 'installed' },
        { name: '6) Detect Installed AI CLIs & Runtimes', value: 'runtimes' },
        { name: 'Exit', value: 'exit' }
      ]
    });

    if (action === 'exit') break;

    if (action === 'chat') {
      const q = await input({ message: 'Ask anything about the 7 SWA Google Ads Agents, SOPs, or runtimes:' });
      if (q.trim()) {
        const res = answerAdvisorQuestion(q);
        for (const sec of res.answerSections) {
          console.log(chalk.bold.green(`\n=== ${sec.topic} ===`));
          console.log(sec.content);
        }
        console.log(chalk.cyan('\nTop Recommended Agents:'));
        for (const a of res.recommendedAgents) {
          console.log(`  - ${chalk.bold.white(a.id)} (${a.category}) -> ${a.repoUrl}`);
        }
      }
    }

    if (action === 'install') {
      const agentId = await select({
        message: 'Select SWA Google Ads Agent to install:',
        choices: AGENTS_CATALOG.map((a) => ({
          name: `${a.id.padEnd(40)} | ${a.category}`,
          value: a.id
        }))
      });
      const runtimeId = await select({
        message: 'Select Target AI CLI Runtime (AI inference & guards will be adapted):',
        choices: Object.values(TARGET_RUNTIMES).map((rt) => ({
          name: `${rt.displayName.padEnd(24)} (${rt.id}) — Provider: ${rt.aiProvider} (${rt.defaultModel})`,
          value: rt.id
        }))
      });

      const plan = planAgentInstallation({ agentId, runtimeId });
      console.log(chalk.bold.yellow('\n--- Pre-Flight Adaptation Plan ---'));
      console.log(`Target Directory: ${plan.targetDir}`);
      console.log(`AI Provider:      ${plan.aiProvider} (model: ${plan.model})`);
      for (const ch of plan.plannedChanges) {
        console.log(`  [${ch.action}] ${ch.file} — ${ch.detail}`);
      }

      const proceed = await confirm({ message: 'Proceed with clone, runtime adaptation, and npm install?', default: true });
      if (proceed) {
        const result = installAgentForRuntime({ agentId, runtimeId, runNpmInstall: true });
        console.log(chalk.bold.green(`\n✔ Installed ${result.installation.agentId} (${result.installation.runtime})`));
        console.log(`  Location: ${result.installation.targetDir}`);
        console.log('  Next Steps:');
        result.nextSteps.forEach((s) => console.log(`    - ${s}`));
      }
    }

    if (action === 'register') {
      const runtimeId = await select({
        message: 'Register swa-ai-agent-for-google-ads-mcp into which AI CLI?',
        choices: Object.values(TARGET_RUNTIMES).map((rt) => ({
          name: `${rt.displayName} (${rt.getGlobalMcpConfigPath()})`,
          value: rt.id
        }))
      });
      const writeNow = await confirm({ message: 'Write directly to MCP config file (No = preview snippet only)?', default: true });
      const res = registerMcpServerInRuntime({
        runtimeId,
        serverName: 'swa-ai-agent-for-google-ads-mcp',
        serverScriptPath: path.join(HUB_ROOT, 'bin', 'mcp-server.js'),
        dryRun: !writeNow
      });
      console.log(chalk.green(`\n${res.written ? '✔ Registered in' : '[Dry-Run] Target'}: ${res.targetPath}`));
      console.log(res.snippet);
    }

    if (action === 'browse') {
      const matrix = compareAgents();
      console.log('');
      for (const row of matrix.comparisonMatrix) {
        console.log(
          `${chalk.bold.white(row.id.padEnd(40))} ${chalk.cyan(row.category.padEnd(36))} MCP:${row.mcpTools ? chalk.green(String(row.mcpTools).padEnd(3)) : chalk.gray('0  ')} ${chalk.gray(row.mutateMode)}`
        );
      }
    }

    if (action === 'installed') {
      const list = listInstalledAgents();
      if (!list.totalInstalled) {
        console.log(chalk.yellow('\nNo SWA Google Ads Agent editions installed yet.'));
      } else {
        console.log('');
        for (const item of list.installations) {
          console.log(
            `[${chalk.green(item.runtime.padEnd(11))}] ${chalk.bold.white(item.agentId.padEnd(38))} ${item.model} -> ${item.targetDir}`
          );
        }
      }
    }

    if (action === 'runtimes') {
      const detected = detectLocalRuntimes();
      console.log('');
      for (const rt of detected) {
        const status = rt.detected.cliInstalled ? chalk.green('CLI detected') : chalk.gray('CLI not on PATH');
        const keyStatus = rt.detected.hasApiKeyInEnv ? chalk.green('API key in env') : chalk.yellow('no API key in env');
        console.log(`${chalk.bold.white(rt.id.padEnd(13))} ${rt.displayName.padEnd(24)} | ${status} | ${keyStatus} | Model: ${rt.defaultModel}`);
      }
    }
  }
}

const program = new Command();

program
  .name('swa-ads-agent')
  .description(
    'Local SWA AI Agent for Google Ads MCP Hub & Multi-Runtime Installer — chat with all 7 SWA Google Ads Agent systems and single-prompt install runtime-adapted editions for Google Antigravity CLI, Claude Code CLI, OpenAI Codex CLI, and GitHub Copilot CLI.'
  )
  .version('1.0.0');

program
  .command('agents')
  .description('List all 7 supported SWA Google Ads AI Agent systems')
  .option('--json', 'Output JSON')
  .action((opts) => {
    if (opts.json) {
      console.log(JSON.stringify(AGENTS_CATALOG, null, 2));
      return;
    }
    console.log(chalk.bold.cyan('\n=== SWA Google Ads AI Agent Suite (7 Systems) ===\n'));
    for (const a of AGENTS_CATALOG) {
      console.log(`${chalk.bold.white(a.id.padEnd(40))} ${chalk.cyan(a.category)}`);
      console.log(`  ${chalk.gray(a.repoUrl)} | Primary CLI: ${chalk.green(a.primaryBin)}${a.hasMcpServer ? ` | MCP Tools: ${a.mcpToolCount}` : ''}`);
    }
    console.log('');
  });

program
  .command('runtimes')
  .description('List all 4 supported target AI CLI runtimes and detect local environment')
  .option('--json', 'Output JSON')
  .action((opts) => {
    const list = detectLocalRuntimes();
    if (opts.json) {
      console.log(JSON.stringify(list, null, 2));
      return;
    }
    console.log(chalk.bold.cyan('\n=== Supported Target AI CLI Runtimes ===\n'));
    for (const rt of list) {
      console.log(
        `${chalk.bold.white(rt.id.padEnd(13))} ${rt.displayName.padEnd(24)} | Provider: ${chalk.cyan(rt.aiProvider.padEnd(17))} | Default: ${rt.defaultModel}`
      );
      console.log(`  MCP Config: ${chalk.gray(rt.globalMcpConfigPath)} | Instructions: ${rt.projectInstructionFile}`);
    }
    console.log('');
  });

program
  .command('chat <question...>')
  .description('Ask the SWA Google Ads Agent Advisor about any of the 7 systems, SOPs, or runtimes')
  .option('-r, --runtime <runtime>', 'Preferred runtime (antigravity, claude-code, codex, copilot)')
  .option('-a, --agent <agentId>', 'Focus on a specific agent ID')
  .option('--json', 'Output JSON')
  .action((questionParts, opts) => {
    const res = answerAdvisorQuestion(questionParts.join(' '), {
      preferredRuntime: opts.runtime || null,
      focusAgent: opts.agent || null
    });
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    for (const sec of res.answerSections) {
      console.log(chalk.bold.green(`\n=== ${sec.topic} ===`));
      console.log(sec.content);
    }
    console.log(chalk.bold.cyan('\nRecommended Agents:'));
    for (const a of res.recommendedAgents) {
      console.log(`  - ${chalk.bold.white(a.id)}: ${a.repoUrl}`);
    }
    console.log('');
  });

program
  .command('plan <agentId>')
  .description('Preview multi-runtime installation & AI model adaptation plan without writing files')
  .requiredOption('-r, --runtime <runtime>', 'Target runtime: antigravity, claude-code, codex, or copilot')
  .option('-d, --dir <targetDir>', 'Custom local target directory')
  .option('-m, --model <model>', 'Override default AI model')
  .option('--json', 'Output JSON')
  .action((agentId, opts) => {
    const plan = planAgentInstallation({
      agentId,
      runtimeId: opts.runtime,
      targetDir: opts.dir || null,
      model: opts.model || null
    });
    console.log(JSON.stringify(plan, null, 2));
  });

program
  .command('install <agentId>')
  .description('Clone and adapt a SWA Google Ads Agent for antigravity, claude-code, codex, or copilot')
  .requiredOption('-r, --runtime <runtime>', 'Target runtime: antigravity, claude-code, codex, or copilot')
  .option('-d, --dir <targetDir>', 'Custom installation directory')
  .option('-m, --model <model>', 'Override default AI model')
  .option('--bridge-mode <mode>', 'AI bridge mode: auto, api, cli, interactive', 'auto')
  .option('--skip-npm-install', 'Skip running npm install inside target directory')
  .option('--overwrite', 'Overwrite target directory if it already exists')
  .option('--config <path>', 'Copy existing Google Ads OAuth2 config.json into the installed edition')
  .option('--register-mcp', 'Register MCP server in target runtime config (for MCP-enabled agents)')
  .option('--json', 'Output JSON')
  .action((agentId, opts) => {
    const res = installAgentForRuntime({
      agentId,
      runtimeId: opts.runtime,
      targetDir: opts.dir || null,
      model: opts.model || null,
      bridgeMode: opts.bridgeMode,
      runNpmInstall: !opts.skipNpmInstall,
      overwrite: Boolean(opts.overwrite),
      existingConfigPath: opts.config || null,
      registerMcp: Boolean(opts.registerMcp)
    });
    if (opts.json) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    console.log(chalk.bold.green(`\n✔ Installed ${res.installation.agentId} for ${res.installation.runtimeDisplayName}`));
    console.log(`  Path:          ${res.installation.targetDir}`);
    console.log(`  AI Provider:   ${res.installation.aiProvider} (model: ${res.installation.model})`);
    console.log(`  Adapted Files: ${res.installation.adaptedFilesCount} (syntax verified: ${res.installation.syntaxVerified})`);
    console.log(chalk.cyan('\nNext Steps:'));
    res.nextSteps.forEach((s) => console.log(`  - ${s}`));
    console.log('');
  });

program
  .command('install-suite')
  .description('Install multiple (or all 7) SWA Google Ads Agents adapted for one target AI CLI runtime')
  .requiredOption('-r, --runtime <runtime>', 'Target runtime: antigravity, claude-code, codex, or copilot')
  .option('--agents <ids>', 'Comma-separated agent IDs (omit for all 7)')
  .option('--root <dir>', 'Root install directory')
  .option('-m, --model <model>', 'Override AI model')
  .option('--skip-npm-install', 'Skip npm install')
  .option('--overwrite', 'Overwrite existing directories')
  .option('--config <path>', 'Shared Google Ads OAuth2 config.json path')
  .option('--register-mcp', 'Auto-register MCP-enabled agents')
  .action((opts) => {
    const ids = opts.agents ? opts.agents.split(',').map((s) => s.trim()).filter(Boolean) : null;
    const res = installSuiteForRuntime({
      agentIds: ids,
      runtimeId: opts.runtime,
      installRoot: opts.root || null,
      model: opts.model || null,
      runNpmInstall: !opts.skipNpmInstall,
      overwrite: Boolean(opts.overwrite),
      existingConfigPath: opts.config || null,
      registerMcp: Boolean(opts.registerMcp)
    });
    console.log(JSON.stringify(res, null, 2));
  });

program
  .command('installed')
  .description('List all locally installed SWA Google Ads Agent editions')
  .option('-r, --runtime <runtime>', 'Filter by runtime')
  .option('--json', 'Output JSON')
  .action((opts) => {
    const res = listInstalledAgents({ runtimeId: opts.runtime || null });
    console.log(JSON.stringify(res, null, 2));
  });

program
  .command('register')
  .description('Register THIS SWA Hub MCP server into Antigravity CLI, Claude Code, Codex CLI, or GitHub Copilot CLI')
  .requiredOption('-r, --runtime <runtime>', 'Target runtime: antigravity, claude-code, codex, or copilot')
  .option('--config-path <path>', 'Custom MCP config path override')
  .option('--dry-run', 'Preview snippet without writing to disk')
  .action((opts) => {
    const rt = resolveRuntime(opts.runtime);
    if (!rt) {
      console.error(chalk.red(`Unsupported runtime "${opts.runtime}". Choose: antigravity, claude-code, codex, copilot.`));
      process.exit(1);
    }
    const res = registerMcpServerInRuntime({
      runtimeId: rt.id,
      serverName: 'swa-ai-agent-for-google-ads-mcp',
      serverScriptPath: path.join(HUB_ROOT, 'bin', 'mcp-server.js'),
      configPathOverride: opts.configPath || null,
      dryRun: Boolean(opts.dryRun)
    });
    if (opts.dryRun) {
      console.log(chalk.cyan(`\n[Dry-Run] Target config: ${res.targetPath}\n`));
      console.log(res.snippet);
    } else {
      console.log(chalk.green(`✔ Registered swa-ai-agent-for-google-ads-mcp in ${res.targetPath}`));
    }
  });

program
  .command('mcp')
  .description('Start the local Stdio MCP server (compatible with Antigravity, Claude Code, Codex, and Copilot)')
  .action(async () => {
    await import('./mcp-server.js');
  });

program.action(async () => {
  await interactiveMenu();
});

program.parseAsync(process.argv).catch((err) => {
  console.error(chalk.red(`\nError: ${err.message}`));
  process.exit(1);
});
