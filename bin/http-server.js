#!/usr/bin/env node

import http from 'http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createSwaGoogleAdsHubMcpServer, TOOL_NAMES } from '../src/mcp/server.js';
import { AGENTS_CATALOG } from '../src/catalog/agentsCatalog.js';
import { buildRemoteMcpRegistrationSpec } from '../src/installer/mcpConfigManager.js';
import { loadSopsKnowledgeBase } from '../src/sops/sopEngine.js';
import { loadOffersCatalog } from '../src/offers/negotiationEngine.js';

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const OPTIONAL_API_KEY = (process.env.MCP_API_KEY || '').trim();
const MAX_BODY_BYTES = 64 * 1024; // 64 KB
const RATE_LIMIT_MAX = Math.max(1, Number(process.env.RATE_LIMIT_MAX || 60));
const RATE_LIMIT_WINDOW_MS = Math.max(1000, Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000));
const RATE_LIMIT_MAX_ENTRIES = 10_000;
const TRUST_PROXY_HOPS = Math.max(1, Number(process.env.TRUST_PROXY_HOPS || 1));

const rateLimitStore = new Map();

function pruneRateLimitStore(now) {
  for (const [ip, entry] of rateLimitStore) {
    if (entry.resetAt <= now) {
      rateLimitStore.delete(ip);
    }
  }
  while (rateLimitStore.size > RATE_LIMIT_MAX_ENTRIES) {
    const oldestKey = rateLimitStore.keys().next().value;
    rateLimitStore.delete(oldestKey);
  }
}

const rateLimitPruneTimer = setInterval(() => {
  pruneRateLimitStore(Date.now());
}, RATE_LIMIT_WINDOW_MS);
rateLimitPruneTimer.unref();

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) {
    const parts = String(xff)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      // Cloud Run appends the verified client IP on the right; using the rightmost trusted hop prevents XFF spoofing.
      const idx = Math.max(0, parts.length - TRUST_PROXY_HOPS);
      return parts[idx];
    }
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(req, res) {
  const now = Date.now();
  const ip = getClientIp(req);
  let entry = rateLimitStore.get(ip);

  if (!entry || entry.resetAt <= now) {
    if (rateLimitStore.size >= RATE_LIMIT_MAX_ENTRIES) {
      pruneRateLimitStore(now);
    }
    entry = { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS };
    rateLimitStore.set(ip, entry);
  } else {
    entry.count += 1;
  }

  const remaining = Math.max(0, RATE_LIMIT_MAX - entry.count);
  const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_MAX));
  res.setHeader('X-RateLimit-Remaining', String(remaining));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

  if (entry.count > RATE_LIMIT_MAX) {
    res.writeHead(429, {
      'Content-Type': 'application/json; charset=utf-8',
      'Retry-After': String(retryAfterSec)
    });
    res.end('{"error":"Too Many Requests"}');
    return false;
  }
  return true;
}

function resolvePublicBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) {
    return process.env.PUBLIC_BASE_URL.replace(/\/+$/, '');
  }
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`).split(',')[0].trim();
  return `${proto}://${host}`;
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Cache-Control', 'no-store');
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, Mcp-Session-Id');
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
}

function isStrictJsonContentType(req) {
  const raw = String(req.headers['content-type'] || '');
  const mediaType = raw.split(';')[0].trim().toLowerCase();
  return mediaType === 'application/json';
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const declaredLength = Number(req.headers['content-length']);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      const err = new Error(`Request payload too large (max ${MAX_BODY_BYTES} bytes)`);
      err.statusCode = 413;
      req.resume();
      reject(err);
      return;
    }

    const chunks = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        settled = true;
        chunks.length = 0;
        const err = new Error(`Request payload too large (max ${MAX_BODY_BYTES} bytes)`);
        err.statusCode = 413;
        req.resume();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve(undefined);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        const parseErr = new Error(`Invalid JSON body: ${err.message}`);
        parseErr.statusCode = 400;
        reject(parseErr);
      }
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders });
  res.end(JSON.stringify(payload, null, 2));
}

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (pathname === '/health' && req.method === 'GET') {
    const sopKb = loadSopsKnowledgeBase();
    const offerCat = loadOffersCatalog();
    sendJson(res, 200, {
      status: 'ok',
      service: 'swa-ai-agent-for-google-ads-mcp',
      version: '1.3.0',
      transport: 'streamable-http',
      mode: 'remote',
      agentsSupported: AGENTS_CATALOG.length,
      sopSuitesLoaded: sopKb.clickUpPortfolioSuites.length,
      googleAdsStrategiesLoaded: sopKb.googleAdsStrategies.length,
      offersLoaded: offerCat.offers.length,
      toolsRegistered: TOOL_NAMES.length
    });
    return;
  }

  if (!checkRateLimit(req, res)) {
    return;
  }

  if (pathname === '/' && req.method === 'GET') {
    const baseUrl = resolvePublicBaseUrl(req);
    const mcpUrl = `${baseUrl}/mcp`;
    const sopKb = loadSopsKnowledgeBase();
    const offerCat = loadOffersCatalog();
    sendJson(res, 200, {
      name: 'SWA AI Agent for Google Ads MCP',
      version: '1.3.0',
      transport: 'Streamable HTTP (MCP)',
      mcpEndpoint: mcpUrl,
      healthEndpoint: `${baseUrl}/health`,
      authRequired: Boolean(OPTIONAL_API_KEY),
      modules: [
        '7 SWA Google Ads AI Agent Systems + Official 2D System Circuits + Multi-Runtime Installer',
        `Portfolio & Google Ads SOP Chat (${sopKb.clickUpPortfolioSuites.length} ClickUp Suites + ${sopKb.googleAdsStrategies.length} Google Ads Strategy Skills)`,
        `Agent-to-Agent Needs Discovery, Offer Matching & Negotiation (${offerCat.offers.length} SWA Offers)`
      ],
      toolsRegistered: TOOL_NAMES,
      supportedAgents: AGENTS_CATALOG.map((a) => ({
        id: a.id,
        name: a.name,
        repoUrl: a.repoUrl,
        visualization: a.visualization
      })),
      offersSummary: offerCat.offers.map((o) => ({
        id: o.id,
        shortName: o.shortName,
        monthlyNetEur: o.pricing.monthlyNetEur,
        setupNetEur: o.pricing.setupNetEur,
        cancellationTerms: o.pricing.cancellationTerms
      })),
      quickConnect: {
        claudeCode: buildRemoteMcpRegistrationSpec({ runtimeId: 'claude-code', remoteUrl: mcpUrl }),
        codexCli: buildRemoteMcpRegistrationSpec({ runtimeId: 'codex', remoteUrl: mcpUrl }),
        copilotCli: buildRemoteMcpRegistrationSpec({ runtimeId: 'copilot', remoteUrl: mcpUrl }),
        antigravityCli: buildRemoteMcpRegistrationSpec({ runtimeId: 'antigravity', remoteUrl: mcpUrl })
      }
    });
    return;
  }

  if (pathname === '/mcp') {
    // Optional Bearer token authentication (only active when MCP_API_KEY env var is set)
    if (OPTIONAL_API_KEY) {
      const auth = String(req.headers.authorization || '');
      if (auth !== `Bearer ${OPTIONAL_API_KEY}`) {
        sendJson(res, 401, { error: 'Unauthorized: invalid or missing Bearer token.' });
        return;
      }
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, {
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: 'Method not allowed on stateless MCP endpoint. Send JSON-RPC requests via POST /mcp.'
        },
        id: null
      });
      return;
    }

    if (!isStrictJsonContentType(req)) {
      sendJson(res, 415, {
        jsonrpc: '2.0',
        error: {
          code: -32700,
          message: 'Unsupported Media Type: Content-Type must be application/json.'
        },
        id: null
      });
      return;
    }

    let parsedBody;
    try {
      parsedBody = await readJsonBody(req);
    } catch (err) {
      const status = err?.statusCode === 413 ? 413 : 400;
      sendJson(
        res,
        status,
        {
          jsonrpc: '2.0',
          error: { code: -32700, message: err.message },
          id: null
        },
        status === 413 ? { Connection: 'close' } : {}
      );
      return;
    }

    // Stateless per-request MCP server & transport (ideal for Google Cloud Run scale-to-zero)
    const publicBaseUrl = resolvePublicBaseUrl(req);
    const mcpServer = createSwaGoogleAdsHubMcpServer({ mode: 'remote', publicBaseUrl });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });

    res.on('close', () => {
      transport.close().catch(() => {});
      mcpServer.close().catch(() => {});
    });

    try {
      await mcpServer.connect(transport);
      await transport.handleRequest(req, res, parsedBody);
    } catch (err) {
      if (!res.headersSent) {
        sendJson(res, 500, {
          jsonrpc: '2.0',
          error: { code: -32603, message: err?.message || 'Internal MCP server error' },
          id: parsedBody?.id ?? null
        });
      }
    }
    return;
  }

  sendJson(res, 404, { error: 'Not Found', endpoints: ['GET /', 'GET /health', 'POST /mcp'] });
});

server.listen(PORT, HOST, () => {
  console.log(
    `[swa-ai-agent-for-google-ads-mcp] Streamable HTTP MCP listening on http://${HOST}:${PORT} (POST /mcp, GET /health)`
  );
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
