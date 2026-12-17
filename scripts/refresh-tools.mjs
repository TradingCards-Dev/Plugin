#!/usr/bin/env node
/**
 * Save the server's current tool list into the plugin, for when it starts without a connection.
 * Run before a release: node scripts/refresh-tools.mjs https://app.tradingcards.dev
 */
import { writeFileSync } from 'node:fs';

const base = process.argv[2];
if (!base) throw new Error('Give the server address, such as https://app.tradingcards.dev');
const ask = async (method, params) => {
  const res = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  return (await res.json()).result;
};
const { instructions } = await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'refresh', version: '0' } });
const { tools } = await ask('tools/list', {});
writeFileSync(new URL('../plugins/trading-cards/server/tools.json', import.meta.url), `${JSON.stringify({ instructions, tools }, null, 1)}\n`);
console.log(`Saved ${tools.length} tools.`);
