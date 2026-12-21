// Exercise the actual stdio entry point and compare the served and packaged tool inventories.
// With no URL the loopback port is intentionally unavailable and exercises offline discovery.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../plugins/trading-cards/', import.meta.url);
const json = name => JSON.parse(readFileSync(new URL(name, root), 'utf8'));
const { version } = json('server/config.json');
for (const file of ['.claude-plugin/plugin.json', '.codex-plugin/plugin.json']) assert.equal(json(file).version, version);
for (const file of ['.mcp.json', json('.codex-plugin/plugin.json').mcpServers]) {
  assert.deepEqual(Object.keys(json(file).mcpServers), ['trading-cards'], file);
}
const local = ['sign_in', 'sign_out', 'list_cli_accounts', 'add_portal', 'upload_app'];
const packaged = json('server/tools.json');
assert.equal(packaged.tools.length, 34);
const base = process.argv[2] || 'http://127.0.0.1:1';
const requests = [
  { id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version } } },
  { id: 2, method: 'tools/list', params: {} },
].map(m => ({ jsonrpc: '2.0', ...m }));
if (process.argv[2]) {
  for (const req of requests) {
    const res = await fetch(new URL('/mcp', base), { method: 'POST', redirect: 'error', headers: {
      accept: 'application/json, text/event-stream', 'content-type': 'application/json',
    }, body: JSON.stringify(req), signal: AbortSignal.timeout(15000) });
    assert.ok(res.ok);
    const { result } = await res.json();
    if (req.id === 1) assert.equal(result.instructions, packaged.instructions);
    else assert.deepEqual(result.tools, packaged.tools);
  }
}
const result = spawnSync(process.execPath, [fileURLToPath(new URL('server/trading-cards.mjs', root))], {
  env: { ...process.env, TRADING_CARDS_URL: base }, encoding: 'utf8', timeout: 20000,
  input: requests.map(m => JSON.stringify(m)).join('\n') + '\n',
});
assert.equal(result.status, 0, result.stderr);
const responses = result.stdout.trim().split('\n').map(line => JSON.parse(line));
const { serverInfo } = responses.find(r => r.id === 1).result;
assert.equal(serverInfo.version, version);
const ui = json('.codex-plugin/plugin.json').interface;
assert.equal(json('.claude-plugin/plugin.json').icon, ui.logo);
assert.equal(ui.composerIcon, ui.logo);
assert.equal(ui.composerIconDark, ui.logoDark);
for (const path of [ui.logo, ui.logoDark]) {
  const png = readFileSync(new URL(path, root));
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.equal(png.readUInt32BE(16), 512);
  assert.equal(png.readUInt32BE(20), 512);
}
assert.equal(serverInfo.icons[0].src, 'data:image/png;base64,' + readFileSync(new URL(ui.logo, root), 'base64'));
const tools = responses.find(r => r.id === 2).result.tools;
assert.deepEqual(tools.slice(0, local.length).map(t => t.name), local);
assert.deepEqual(tools.slice(local.length), packaged.tools);
assert.equal(new Set(tools.map(t => t.name)).size, 39);
const skills = readdirSync(new URL('skills/', root), {withFileTypes:true}).filter(d => d.isDirectory()).map(d => d.name);
assert.equal(skills.length, 5);
assert.ok(skills.includes('build-from-context'));
for (const skill of skills) assert.ok(readFileSync(new URL('skills/' + skill + '/SKILL.md', root), 'utf8').includes('name: ' + skill + '\n'));
console.log('PASS Trading Cards ' + version + ' · 34 hosted + 5 local tools · 5 skills · ' + (process.argv[2] || 'offline inventory'));
