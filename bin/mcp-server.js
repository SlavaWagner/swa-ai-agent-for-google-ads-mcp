#!/usr/bin/env node

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createSwaGoogleAdsHubMcpServer } from '../src/mcp/server.js';

const server = createSwaGoogleAdsHubMcpServer();
const transport = new StdioServerTransport();

await server.connect(transport);
