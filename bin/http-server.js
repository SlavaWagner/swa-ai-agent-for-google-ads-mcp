#!/usr/bin/env node

import http from 'http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createSwaGoogleAdsHubMcpServer, TOOL_NAMES } from '../src/mcp/server.js';
import { AGENTS_CATALOG } from '../src/catalog/agentsCatalog.js';
import { buildRemoteMcpRegistrationSpec } from '../src/installer/mcpConfigManager.js';

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const OPTIONAL_API_KEY = (process.env.MCP_API_KEY || '').trim();

function resolvePublicBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) {
    return process.env.PUBLIC_BASE_URL.replace(/\/+$/, '');
  }
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`).split(',')[0].trim();
  return `${proto}://${host}`;
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, Mcp-Session-Id');
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    const MAX_BYTES = 2 * 1024 * 1024;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BYTES) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve(undefined);
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error(`Invalid JSON body: ${err.message}`));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload, null, 2));
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (pathname === '/health' && req.method === 'GET') {
    sendJson(res, 200, {
      status: 'ok',
      service: 'swa-ai-agent-for-google-ads-mcp',
      version: '1.0.0',
      transport: 'streamable-http',
      mode: 'remote',
      agentsSupported: AGENTS_CATALOG.length,
      toolsRegistered: TOOL_NAMES.length
    });
    return;
  }

  if (pathname === '/' && req.method === 'GET') {
    const baseUrl = resolvePublicBaseUrl(req);
    const mcpUrl = `${baseUrl}/mcp`;
    sendJson(res, 200, {
      name: 'SWA AI Agent for Google Ads MCP',
      version: '1.0.0',
      transport: 'Streamable HTTP (MCP)',
      mcpEndpoint: mcpUrl,
      healthEndpoint: `${baseUrl}/health`,
      authRequired: Boolean(OPTIONAL_API_KEY),
      supportedAgents: AGENTS_CATALOG.map((a) => ({ id: a.id, name: a.name, repoUrl: a.repoUrl })),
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

    let parsedBody;
    try {
      parsedBody = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, {
        jsonrpc: '2.0',
        error: { code: -32700, message: err.message },
        id: null
      });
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
