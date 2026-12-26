# SWA AI Agent for Google Ads MCP (`swa-ai-agent-for-google-ads-mcp`)

> **Local Multi-Runtime MCP Hub & Single-Prompt Installer for the Complete SWA Google Ads AI Agent Suite (7 Systems)**
>
> 1. **Chat & Explore**: Ask questions directly inside your AI CLI about all **7 SWA Google Ads AI Agent systems**, their architectures, sub-agents, mathematical scoring models, the **11 High-Ticket Lead Gen SOPs**, OAuth2 setup, and safety guardrails.
> 2. **Single-Prompt Install & Multi-Runtime Adaptation**: Install any (or all 7) SWA Google Ads Agent repositories in a single prompt — choosing whether to run them natively in **Google Antigravity CLI (`agy`)**, or automatically creating **separate, runtime-adapted local editions** where AI model inference and runtime guards execute natively through **Claude Code CLI (`claude`)**, **OpenAI Codex CLI (`codex`)**, or **GitHub Copilot CLI (`copilot`)**.
>
> **Unofficial Software Notice:** This is an independent, unofficial open-source project by Slava Wagner. It is not affiliated with, endorsed by, or maintained by Google LLC, Anthropic, OpenAI, or GitHub.

---

## Architecture: How Multi-Runtime Adaptation Works

All 7 upstream SWA Google Ads Agent repositories were originally engineered for **Google Antigravity CLI (`agy`)** (using Google Gemini / the Antigravity Agent Bridge and Antigravity runtime guards).

When a user installs an agent through `swa-ai-agent-for-google-ads-mcp` for **Claude Code**, **OpenAI Codex CLI**, or **GitHub Copilot CLI**, this MCP server creates an **isolated local edition** on the user's machine (`~/swa-google-ads-agents/<runtime>/<repo-name>`) and performs a deterministic, syntax-verified adaptation:

```text
+-----------------------------------------------------------------------------+
|            swa-ai-agent-for-google-ads-mcp (Local Stdio MCP Hub)            |
|   Works natively in: Antigravity | Claude Code | Codex CLI | Copilot CLI    |
+--------------------------------------+--------------------------------------+
                                       |
             +-------------------------+-------------------------+
             |                                                   |
             v                                                   v
  [A] CONVERSATIONAL ADVISOR                        [B] SINGLE-PROMPT INSTALLER
  - swa_list_agents (7 Systems)                     - swa_list_runtimes (Auto-Detect)
  - swa_get_agent_details                           - swa_plan_installation (Dry-Run)
  - swa_chat_advisor (Q&A + 11 SOPs)                - swa_install_agent / suite
  - swa_compare_agents                              - swa_generate_mcp_config
                                                                 |
                                                                 v
            +--------------------------------------------------------------------+
            |          ISOLATED PER-RUNTIME LOCAL EDITIONS ON YOUR MACHINE       |
            |                                                                    |
            |  ~/swa-google-ads-agents/                                          |
            |  ├── antigravity/<repo>   -> Native Gemini / Antigravity Bridge    |
            |  ├── claude-code/<repo>   -> Anthropic Claude API / `claude -p`    |
            |  │                           + CLAUDE.md + .mcp.json + /swa-run    |
            |  ├── codex/<repo>         -> OpenAI API / `codex exec`             |
            |  │                           + AGENTS.md + codex-mcp-config.toml   |
            |  └── copilot/<repo>       -> GitHub Models API / `copilot -p`      |
            |                              + .github/copilot-instructions.md     |
            +--------------------------------------------------------------------+
```

### What Gets Adapted in Non-Antigravity Editions
For every cloned copy targeting `claude-code`, `codex`, or `copilot`:
1. **Universal AI Provider Injection (`src/swaRuntimeProvider.js`)**: Zero-extra-dependency ESM runtime engine (built on Node 18+ `fetch` & `child_process`) supporting direct provider APIs, headless CLI bridges (`claude -p`, `codex exec`, `copilot -p`), and interactive bridge fallbacks.
2. **Drop-In LLM Hook Adaptation (`src/gemini.js`)**: Automatically detects the repository's exact signature (`generateText(apiKey, systemPrompt, userPrompt, modelName, jsonMode)` or `generateText({ systemPrompt, userPrompt, ... })` + `hasGeminiKey`), backs up the original as `src/gemini.antigravity.bak.js`, and routes all AI completions to the selected runtime's model instead of Antigravity/Gemini.
3. **Runtime Guard Adaptation (`src/guard.js` or `bin/index.js`)**: Backs up the original Antigravity-only guard and adapts it so the CLI & MCP server execute natively inside Claude Code, Codex CLI, or GitHub Copilot CLI without being blocked.
4. **Native CLI Instruction & MCP Files**: Generates `CLAUDE.md` + `.mcp.json` + `.claude/commands/swa-run.md` (Claude Code), `AGENTS.md` + `codex-mcp-config.toml` (Codex CLI), or `.github/copilot-instructions.md` + `.copilot/mcp-config.json` (GitHub Copilot CLI).
5. **Automated Verification & Audit Manifest**: Runs `node --check` on every generated/patched JavaScript file and writes `.swa-runtime.json` and `RUNTIME_ADAPTATION_MANIFEST.json`.

---

## Supported SWA Google Ads AI Agent Systems (All 7 Repositories)

| # | Repository ID | Focus & Capabilities | MCP Tools | Upstream Repository |
| :- | :--- | :--- | :-: | :--- |
| **1** | `ai-ads-pipeline` | 4-agent RSA/PMax creative pipeline, landing page grounding, 40 angles, 25 High-Conversion Hooks, Keyword Planner chat & 11 SOPs | — | [SlavaWagner/ai-ads-pipeline](https://github.com/SlavaWagner/ai-ads-pipeline) |
| **2** | `agent-swarms-predictive-asset-testing` | Pre-launch simulation: 400 variants, 6-D Decision Matrix, 5-Persona Customer Swarm (Walter, Christian, Jonas, Sarah, Alexander) & 30-day Holt-Winters ETS forecast | — | [SlavaWagner/agent-swarms-predictive-asset-testing](https://github.com/SlavaWagner/agent-swarms-predictive-asset-testing) |
| **3** | `winning-ads-agent-for-google-ads` | Mathematical Asset-Recombination (Group Factor x Performance Label Weight x PMax Similarity) compiling historical winners into PAUSED Super Ads | — | [SlavaWagner/winning-ads-agent-for-google-ads](https://github.com/SlavaWagner/winning-ads-agent-for-google-ads) |
| **4** | `ads-automation-kit` | Complete campaign operations workspace: 56 Google Ads MCP tools + 16 Paired MCP Domain Agents + 9 R&D Intelligence Agents | **56** | [SlavaWagner/ads-automation-kit](https://github.com/SlavaWagner/ads-automation-kit) |
| **5** | `swa-google-ads-mcp` | Standalone Google Ads MCP server with full Reporting, Research/Keyword Planner, GAQL, and validated Mutate/Create/Exclude APIs | **56** | [SlavaWagner/swa-google-ads-mcp](https://github.com/SlavaWagner/swa-google-ads-mcp) |
| **6** | `ads-multi-agent-system` | Flagship 5-pillar control plane: Event Listener, 384-D Episodic Vector Memory, 5-Persona Calibrated Swarm, 14-day Closed-Loop Calibration, Tiered Autonomy (Tier 0/1/2) & `agents-build-agents` | **63** | [SlavaWagner/ads-multi-agent-system](https://github.com/SlavaWagner/ads-multi-agent-system) |
| **7** | `advanced-google-ads-audit` | Read-only High-Ticket Lead Gen account audit scoring live compliance against all 11 Google Ads Strategy SOPs with step-by-step roadmaps | — | [SlavaWagner/advanced-google-ads-audit](https://github.com/SlavaWagner/advanced-google-ads-audit) |

---

## Supported AI CLI Runtimes

| Runtime ID | AI CLI | AI Model Processing Backend | Default Model | Global MCP Config File |
| :--- | :--- | :--- | :--- | :--- |
| `antigravity` | **Google Antigravity CLI (`agy`)** | Native Google Gemini API / Antigravity Agent Bridge | `gemini-2.5-flash` | `~/.gemini/config/mcp_config.json` |
| `claude-code` | **Claude Code CLI (`claude`)** | Anthropic Messages API (`ANTHROPIC_API_KEY`) or `claude -p` CLI bridge | `claude-sonnet-4-20250514` | `~/.claude.json` (plus project `.mcp.json`) |
| `codex` | **OpenAI Codex CLI (`codex`)** | OpenAI API (`OPENAI_API_KEY`) or `codex exec` CLI bridge | `gpt-4.1` | `~/.codex/config.toml` |
| `copilot` | **GitHub Copilot CLI (`copilot`)** | GitHub Models API (`GITHUB_TOKEN` / `GH_TOKEN`) or `copilot -p` CLI bridge | `openai/gpt-4.1` | `~/.copilot/mcp-config.json` |

---

## Quick Start: Connect via Remote Cloud Run MCP OR Local Stdio

### Option A — Instant Remote MCP on Google Cloud Run (Zero Local Hub Setup)

Connect your AI CLI directly to the live Streamable HTTP MCP endpoint hosted on Google Cloud Run:
* **Base URL:** `https://mcp.slavawagner.de/`
* **MCP Endpoint:** `https://mcp.slavawagner.de/mcp`
* **Health Check:** `https://mcp.slavawagner.de/health`

In remote mode, conversational Q&A runs directly on Cloud Run while `swa_install_agent` returns a complete local execution bundle (`remote-bundle`) so your local AI CLI clones the target repo and adapts AI processing directly on your computer (keeping your Google Ads OAuth2 credentials 100% local).

**Claude Code CLI:**
```bash
claude mcp add --transport http swa-ai-agent-for-google-ads-mcp "https://mcp.slavawagner.de/mcp"
```

**OpenAI Codex CLI (`~/.codex/config.toml`):**
```toml
[mcp_servers."swa-ai-agent-for-google-ads-mcp"]
url = "https://mcp.slavawagner.de/mcp"
```

**GitHub Copilot CLI (`~/.copilot/mcp-config.json`):**
```json
{
  "mcpServers": {
    "swa-ai-agent-for-google-ads-mcp": {
      "type": "http",
      "url": "https://mcp.slavawagner.de/mcp",
      "tools": ["*"]
    }
  }
}
```

**Google Antigravity CLI (`~/.gemini/config/mcp_config.json`):**
```json
{
  "mcpServers": {
    "swa-ai-agent-for-google-ads-mcp": {
      "serverUrl": "https://mcp.slavawagner.de/mcp"
    }
  }
}
```

### Option B — Local Stdio MCP Hub (Direct Local Disk Installation)

#### 1. Clone & Install
```bash
git clone https://github.com/SlavaWagner/swa-ai-agent-for-google-ads-mcp.git
cd swa-ai-agent-for-google-ads-mcp
npm install
npm link   # Optional: exposes `swa-ads-agent` and `swa-ads-agent-mcp` globally
```

#### 2. Register into Your Preferred AI CLI (One Command)
Choose whichever AI CLI you use — you can register into one or all four:

```bash
# Google Antigravity CLI (~/.gemini/config/mcp_config.json)
node bin/cli.js register --runtime antigravity

# Claude Code CLI (~/.claude.json)
node bin/cli.js register --runtime claude-code

# OpenAI Codex CLI (~/.codex/config.toml)
node bin/cli.js register --runtime codex

# GitHub Copilot CLI (~/.copilot/mcp-config.json)
node bin/cli.js register --runtime copilot
```
*(Add `--dry-run` to preview the exact JSON or TOML snippet before writing.)*

### Option C — Self-Host Your Own Instance on Google Cloud Run
```bash
gcloud run deploy swa-ai-agent-for-google-ads-mcp \
  --source . \
  --region europe-west3 \
  --allow-unauthenticated \
  --memory=256Mi --cpu=1 --min-instances=0 --max-instances=5 --port=8080
```
*(Optional: pass `--set-env-vars MCP_API_KEY=<secret>` to require Bearer token authentication on `/mcp`.)*

### 3. Single-Prompt Usage Inside Your AI CLI
Once registered and reloaded in your AI CLI, you can chat or install in a single prompt:

* **Chat about agent capabilities & strategies:**
  > *"Ask the SWA Google Ads MCP advisor how `agent-swarms-predictive-asset-testing` compares to `winning-ads-agent-for-google-ads`, and explain Strategy 01 and Strategy 08."*
* **Single-prompt install for Claude Code:**
  > *"Use `swa_install_agent` to install `ai-ads-pipeline` adapted for `claude-code` so all AI processing runs on Claude instead of Antigravity."*
* **Single-prompt install for OpenAI Codex CLI:**
  > *"Install `ads-multi-agent-system` for `codex` with `register_mcp=true` and share my existing `config.json`."*
* **Single-prompt install for GitHub Copilot CLI:**
  > *"Install `ads-automation-kit` adapted for `copilot` and preview the adaptation plan first."*
* **Single-prompt install for Google Antigravity CLI (Native):**
  > *"Install `advanced-google-ads-audit` natively for `antigravity`."*

---

## Complete MCP Server Inventory

### 11 MCP Tools
| Tool Name | Purpose |
| :--- | :--- |
| `swa_list_agents` | List all 7 SWA Google Ads AI Agent systems with official 2D visualizations (optional MCP-only or tag filter) |
| `swa_get_agent_details` | Full architecture, official 2D visualization, sub-agents, CLI commands, guardrails & optional 11 SOPs for any system |
| `swa_get_agent_visual` | Retrieve official 2D System Circuit visualizations (`markdown`, native MCP `image/png`, or standalone `svg`, light/dark) |
| `swa_chat_advisor` | Natural-language Q&A, architecture explanations, Google Cloud OAuth2 setup, agent recommendations & single-prompt recipes |
| `swa_compare_agents` | Side-by-side comparison matrix across 2+ or all 7 SWA Google Ads Agent systems (with official 2D visuals) |
| `swa_list_runtimes` | List all 4 AI CLI runtimes & auto-detect locally installed CLIs and API keys |
| `swa_plan_installation` | Dry-run preview of every file, LLM hook, guard patch, and MCP config before installing |
| `swa_install_agent` | Single-prompt clone, multi-runtime AI & guard adaptation, `npm install`, syntax check & optional MCP registration |
| `swa_install_suite` | Batch install and adapt multiple (or all 7) SWA Google Ads Agents for a chosen runtime |
| `swa_list_installed` | Inspect all locally installed runtime-adapted SWA agent editions on disk |
| `swa_generate_mcp_config` | Generate or write MCP registration config (JSON or Codex TOML) for this Hub or any installed SWA MCP agent |

---

## Google Ads API v26 & Google Cloud OAuth2 Setup (No Developer Token Required)

> **No Developer Token Needed (Since September 9, 2026):** Google officially retired Google Ads API Developer Tokens on **September 9, 2026**. All 7 SWA Google Ads Agent repositories target **Google Ads API v26** and authenticate directly through your **Google Cloud Project** — no Manager (MCC) account or Developer Token is required.

To connect any installed SWA Google Ads Agent to your Google Ads account:

1. **Create or select a Google Cloud Project** in the [Google Cloud Console](https://console.cloud.google.com/).
2. **Enable the Google Ads API:** Go to **APIs & Services → Library**, search for **Google Ads API**, and click **Enable**.
3. **Choose your API Access Tier** under **Google Cloud Console → Google Ads API → Overview**:
   - **Test Access (Automatic):** Enabled immediately (15,000 ops/day on test accounts).
   - **Explorer Access:** Apply in Cloud Console for live production access (2,880 ops/day, typically auto-approved).
   - **Basic Access:** 15,000 ops/day on live accounts (requires Explorer Access + Google Cloud brand verification).
   - **Standard Access:** Unlimited daily operations (subject to compliance review).
4. **Configure the OAuth Consent Screen** (**Google Auth Platform → Branding / Audience / Data Access**):
   - Select **External** (or **Internal** for Google Workspace organizations) and fill in your App Name and contact emails.
   - Under **Data Access → Scopes**, add `https://www.googleapis.com/auth/adwords`.
   - If using **External** in **Testing** mode, add your Google Ads login email under **Audience → Test users**.
5. **Create an OAuth 2.0 Client ID** (**Google Auth Platform → Clients → Create Client** or **APIs & Services → Credentials → Create Credentials → OAuth client ID**):
   - Choose **Desktop app** (or **Web application** with Authorized redirect URI `http://localhost:8085`).
   - Copy your **Client ID** and **Client Secret**.
6. **Run local setup:** Inside any installed agent edition, run its `setup` command (loopback OAuth2 on `http://localhost:8085`) and enter your Google Ads **Customer ID** (plus optional **Login Customer ID** only if accessing a client account through an MCC).

### 3 MCP Resources
* `swa://catalog/agents` — Full JSON catalog of all 7 SWA Google Ads Agents and 11 SOP strategies
* `swa://catalog/runtimes` — Live local detection and configuration reference for all 4 AI CLI runtimes
* `swa://catalog/installed` — Live registry of locally installed runtime editions

### 2 MCP Prompts
* `swa-single-prompt-install` — Guided single-prompt installation & runtime selection flow
* `swa-ask-advisor` — Interactive advisor prompt for exploring architectures, workflows, and strategies

---

## Direct CLI Usage (Optional Without MCP)

```bash
swa-ads-agent                                          # Interactive menu
swa-ads-agent agents                                   # List all 7 SWA Google Ads Agents
swa-ads-agent runtimes                                 # Detect local AI CLIs & API keys
swa-ads-agent chat "Which agent builds Super Ads?"     # Query advisor from terminal
swa-ads-agent plan ai-ads-pipeline --runtime claude-code
swa-ads-agent install ai-ads-pipeline --runtime claude-code
swa-ads-agent install ads-multi-agent-system --runtime codex --register-mcp
swa-ads-agent installed                                # View installed runtime editions
```

---

## Verification Suite

Run the automated offline verification suite (testing all 7 catalog entries, advisor Q&A, real multi-runtime adaptation across both Family A & Family B repositories for `claude-code`, `codex`, `copilot`, and `antigravity`, `node --check` verification, JSON/TOML MCP config generation, and live Stdio MCP JSON-RPC tool/resource/prompt discovery):

```bash
npm test
```

---

## License

MIT License — see [LICENSE](LICENSE). Copyright (c) 2026 Slava Wagner.

---

## Built with Google Antigravity

This project was created with the help of **Google Antigravity** (`agy`).


---

## Module 2: Chat with Portfolio SOPs & 11 Google Ads Strategy Skills

Users and AI agents can query Slava Wagner Automations' complete operative SOP knowledge base directly over MCP:
- **12 ClickUp Portfolio SOP Suites (DE & EN, 164 structured tasks)** covering Google Ads Lead Gen, Meta Ads Lead Gen, Instagram Abo-Maximierung, YouTube Shorts 1M Views Kit, Google Ads AI Agent Consulting, and BigQuery Forecasting Suite.
- **11 Google Ads High-Ticket SOP Strategy Skills** (`01-conversion-value-hierarchy` through `11-kuenstliche-budget-ueberhoehung` from `SlavaWagner/advanced-google-ads-audit`).

### SOP MCP Tools & Resource
- `swa_list_sops` — List all ClickUp Portfolio SOP suites & 11 Google Ads strategy skills
- `swa_get_sop_details` — Retrieve full step-by-step SOP guide by strategy ID, ClickUp suite ID, or ClickUp Task-ID (e.g. `GA-01`, `META-04`, `YT-05`, `AIC-11`)
- `swa_chat_sops` — Natural-language conversational Q&A grounded in exact SOP steps, KPIs & tools
- Resource: `swa://catalog/sops` · Prompt: `swa-chat-with-sops`

---

## Module 3: Agent-to-Agent Needs Discovery, Offer Matching & Negotiation

Prospects — or **their own AI agents** — can connect to this MCP server to diagnose their marketing needs, match them against all **7 current Slava Wagner Automations Offers**, and negotiate scope, phased rollouts, budgets, and objections within official commercial guardrails (100% monthly cancellation, full account/CRM/AI ownership):

1. `01-ads-offers-pmf-roadmap` — Ads Offers (PMF) Roadmap (**1.680 € netto/Mo**)
2. `02-refinancing-offers-ads` — Refinancing Offers & Ads / Self-Liquidating Funnel (**3.500 € Setup + 2.500 € netto/Mo**)
3. `03-google-ads-lead-gen-840` — Google Ads Leadgenerierung (**840 € netto/Mo**)
4. `04-meta-ads-lead-gen` — Meta Ads Lead Gen & CRM-Sync (**1.260 € netto/Mo**)
5. `05-instagram-abo-maximierung` — Instagram Abo-Maximierung (**840 € netto/Mo**)
6. `06-youtube-shorts-1m-views-kit` — YouTube Shorts 1M Views Kit (**1.260 € netto/Mo**)
7. `07-google-ads-ai-agent-consulting` — Google Ads & AI Agent Use Case Consulting (**420 € netto/Mo**)

### Offer Matching & Negotiation MCP Tools & Resource
- `swa_list_offers` — List all 7 current SWA Offers with transparent pricing & terms
- `swa_match_needs_to_offers` — Weighted 0–100% Fit Matching, phased roadmap & open discovery questions
- `swa_negotiate_offer` — Agent-to-Agent negotiation, phased-entry counter-proposals, objection resolution & Markdown proposal builder
- Resource: `swa://catalog/offers` · Prompt: `swa-agent-negotiate-match`
