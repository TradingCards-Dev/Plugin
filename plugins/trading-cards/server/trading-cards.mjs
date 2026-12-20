#!/usr/bin/env node
/**
 * The Trading Cards plugin's helper: a small MCP server that runs on the user's machine, for Claude, Codex and any
 * other assistant that can start a local MCP server. No dependencies, Node 18 or later.
 *
 * It does what only this machine can: sign in through the browser, hand a portal's key from the HubSpot CLI straight to
 * Trading Cards (the assistant never sees it), and upload a project folder. Every other tool lives on the Trading Cards
 * server and is passed through, so new tools appear without updating the plugin.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir, hostname, tmpdir, userInfo } from 'node:os';
import { basename, delimiter, dirname, isAbsolute, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const { version: VERSION, url: DEFAULT_URL } = JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8'));
const FALLBACK = JSON.parse(readFileSync(join(HERE, 'tools.json'), 'utf8'));
const HOME = join(homedir(), '.trading-cards');
/** Assistants give up on a tool call after about a minute, so a step that waits for the user stops short of that. */
const PATIENCE_MS = 40_000;
/** How long a sign-in page or HubSpot's connect page stays good for once opened. */
const OPEN_MS = 10 * 60_000;

/** Something to tell the user, as opposed to a bug. */
class Say extends Error {}

const readJson = path => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return {};
  }
};

const BASE = (() => {
  const raw = process.env.TRADING_CARDS_URL || readJson(join(HOME, 'config.json')).url || DEFAULT_URL;
  const url = new URL(raw);
  // The token travels with every request, so only over HTTPS, or to this machine.
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error(`Trading Cards needs an https address, not ${raw}`);
  return url.origin;
})();

// ── Signing in ─────────────────────────────────────────────────────────────
const CREDENTIALS = join(HOME, 'credentials.json');

const credentials = () => readJson(CREDENTIALS);
const storedToken = () => credentials().tokens?.[BASE]?.token ?? null;

function saveCredentials(next) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  const draft = `${CREDENTIALS}.${process.pid}`;
  writeFileSync(draft, JSON.stringify(next, null, 2), { mode: 0o600 });
  chmodSync(draft, 0o600);
  renameSync(draft, CREDENTIALS);
}

function forgetToken() {
  const { [BASE]: _gone, ...tokens } = credentials().tokens ?? {};
  saveCredentials({ ...credentials(), tokens });
}

/** What this computer is called in the account page. The suffix keeps two computers with the same name apart. */
function machineName() {
  const saved = credentials();
  const id = saved.machine ?? randomBytes(2).toString('hex');
  if (!saved.machine) saveCredentials({ ...saved, machine: id });
  return `${hostname().replace(/\.(local|lan|home)$/i, '').slice(0, 40)} (${id})`;
}

function openBrowser(url) {
  const [command, args] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]] : ['xdg-open', [url]];
  const child = spawn(command, args, { stdio: 'ignore', detached: true });
  child.on('error', () => undefined);
  child.unref();
}

const page = (title, text) =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:28rem;margin:20vh auto;padding:0 1.5rem;color-scheme:light dark}h1{font-size:1.4rem}</style><h1>${title}</h1><p>${text}</p>`;

/** The sign-in under way, so that asking again waits for the same browser page instead of opening another. */
let signingIn = null;

function startSignIn() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const state = randomBytes(16).toString('base64url');
  const attempt = { url: '', done: null };
  attempt.done = new Promise((settle, fail) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      const answer = (status, title, text) => res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'close' }).end(page(title, text));
      if (url.pathname !== '/callback' || url.searchParams.get('state') !== state) return void answer(404, 'Nothing here', 'This page is only for signing in to Trading Cards.');
      const finish = outcome => {
        server.close();
        clearTimeout(timer);
        outcome();
      };
      const code = url.searchParams.get('code');
      if (!code) {
        answer(200, 'Not connected', 'You can close this tab.');
        return void finish(() => fail(new Say('The user chose not to connect Trading Cards.')));
      }
      http('POST', '/api/agent/token', { json: { code, verifier } }).then(
        ({ token, user }) => {
          const saved = credentials();
          saveCredentials({ ...saved, tokens: { ...saved.tokens, [BASE]: { token, email: user.email } } });
          answer(200, 'Trading Cards is connected', 'Go back to your assistant. You can close this tab.');
          finish(() => settle(user));
        },
        error => {
          answer(400, 'That did not work', 'Go back to your assistant and try again.');
          finish(() => fail(error));
        },
      );
    });
    const timer = setTimeout(() => {
      server.close();
      fail(new Say('The sign-in page was open too long. Call sign_in to start again.'));
    }, OPEN_MS);
    timer.unref();
    server.on('error', fail);
    server.listen(0, '127.0.0.1', () => {
      attempt.url = `${BASE}/connect?${new URLSearchParams({ port: String(server.address().port), challenge, state, name: machineName() })}`;
      openBrowser(attempt.url);
    });
  });
  attempt.done.catch(() => undefined).finally(() => {
    if (signingIn === attempt) signingIn = null;
  });
  return attempt;
}

const WAITING = Symbol('waiting');
const within = (promise, ms) => {
  let timer;
  return Promise.race([promise, new Promise(r => (timer = setTimeout(r, ms, WAITING)))]).finally(() => clearTimeout(timer));
};

async function signIn() {
  signingIn ??= startSignIn();
  const attempt = signingIn;
  const user = await within(attempt.done, PATIENCE_MS);
  if (user === WAITING) {
    throw new Say(`Waiting for the user to approve in the browser. Ask them to click Connect on the Trading Cards page that opened, then make the same call again. If no page opened, give them this link: ${attempt.url}`);
  }
  return user;
}

// ── Talking to Trading Cards ───────────────────────────────────────────────
class Refused extends Say {
  constructor(status, message, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function http(method, path, { token, json, bytes, timeout = 55_000 } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      redirect: 'error',
      headers: {
        Accept: 'application/json, text/event-stream',
        'User-Agent': `trading-cards-plugin/${VERSION}`,
        ...(json !== undefined ? { 'Content-Type': 'application/json' } : bytes ? { 'Content-Type': 'application/zip' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: json !== undefined ? JSON.stringify(json) : bytes,
      signal: AbortSignal.timeout(timeout),
    });
  } catch (error) {
    if (error?.name === 'TimeoutError') throw new Say('Trading Cards did not answer in time. If this was a change, check whether it went through before trying again.');
    throw new Say(`Could not reach Trading Cards at ${BASE}. Check the internet connection.`);
  }
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // Not from the app itself: a proxy's error page, for instance.
  }
  if (!res.ok) throw new Refused(res.status, body?.message ?? `Trading Cards answered with an error (${res.status}). Try again in a moment.`, body);
  return body;
}

/** Run a request as the signed-in user, signing in first when needed. */
async function asUser(request) {
  let token = storedToken();
  if (!token) {
    await signIn();
    token = storedToken();
  }
  try {
    return await request(token);
  } catch (error) {
    if (!(error instanceof Refused) || error.status !== 401) throw error;
    // Signed out in the account page, or another assistant on this computer has signed in again since.
    if (storedToken() === token) {
      forgetToken();
      await signIn();
    }
    return request(storedToken());
  }
}

let requestId = 0;
const rpc = async (method, params, options = {}) => {
  const answer = await http('POST', '/mcp', { json: { jsonrpc: '2.0', id: ++requestId, method, params }, ...options });
  if (answer?.error) throw new Say(answer.error.message);
  return answer.result;
};
const hostedTool = (name, args) => asUser(token => rpc('tools/call', { name, arguments: args }, { token }));

/** What the server offers today, or what it offered when this version was made if it cannot be reached. */
async function hosted() {
  try {
    const [{ instructions }, { tools }] = await Promise.all([
      rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'trading-cards-plugin', version: VERSION } }, { timeout: 5000 }),
      rpc('tools/list', {}, { timeout: 5000 }),
    ]);
    return { instructions, tools };
  } catch {
    return FALLBACK;
  }
}

// ── The HubSpot CLI ────────────────────────────────────────────────────────
/**
 * The accounts in a HubSpot CLI config file. Reads just the shape the CLI writes: a list under `accounts:` (or
 * `portals:` in older files) of flat entries, with the key possibly folded over several lines.
 */
export function parseCliConfig(text) {
  const accounts = [];
  let inList = false;
  let account = null;
  let folded = null;
  const value = raw => {
    const v = raw.trim();
    const quoted = /^(["'])(.*)\1$/.exec(v);
    return quoted ? quoted[2] : v;
  };
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const indent = line.search(/\S/);
    if (folded) {
      if (indent > folded.indent) {
        account[folded.key] += line.trim();
        continue;
      }
      folded = null;
    }
    if (indent === 0 && !line.startsWith('-')) {
      inList = /^(accounts|portals):\s*$/.test(line);
      account = null;
      continue;
    }
    if (!inList) continue;
    const item = /^(\s*)-\s+(.*)$/.exec(line);
    // A dash further in belongs to a list inside the account, such as its scopes.
    if (item && (!account || item[1].length <= account.indent)) accounts.push((account = { indent: item[1].length }));
    else if (item) continue;
    if (!account) continue;
    const [, key, rest] = /^([\w-]+):(.*)$/.exec((item ? item[2] : line).trim()) ?? [];
    if (!key || key in account) continue;
    if (/^\s*[>|][+-]?\s*$/.test(rest)) {
      account[key] = '';
      folded = { key, indent: item ? item[1].length + 2 : indent };
    } else account[key] = value(rest);
  }
  return accounts
    .map(a => ({
      id: a.accountId ?? a.portalId ?? '',
      name: a.name ?? '',
      type: a.accountType ?? '',
      env: a.env ?? 'prod',
      key: a.personalAccessKey ?? '',
      // Changes whenever the account is signed in to again, even when its key stays the same: the token beside it is renewed.
      print: createHash('sha256').update([a.personalAccessKey, a.accessToken, a.expiresAt].join('\n')).digest('hex'),
    }))
    .filter(a => /^\d+$/.test(a.id));
}

function cliAccounts() {
  const places = [process.env.HUBSPOT_CONFIG_PATH, join(homedir(), '.hscli', 'config.yml'), join(homedir(), 'hubspot.config.yml')].filter(Boolean);
  const found = new Map();
  for (const path of places) {
    if (!existsSync(path)) continue;
    for (const a of parseCliConfig(readFileSync(path, 'utf8'))) if (a.key && a.env !== 'qa' && !found.has(a.id)) found.set(a.id, a);
  }
  return found;
}

/**
 * Every `hs` on this computer, first found first. Desktop apps often start without the shell's PATH, so look beside
 * Node and in the usual places as well, and only if none of those has one, ask the shell.
 */
function findAllHs() {
  const names = process.platform === 'win32' ? ['hs.cmd', 'hs.exe'] : ['hs'];
  const found = new Map();
  for (const dir of [...(process.env.PATH ?? '').split(delimiter), dirname(process.execPath), '/opt/homebrew/bin', '/usr/local/bin']) {
    for (const name of names) {
      if (!dir || !existsSync(join(dir, name))) continue;
      let real = join(dir, name);
      try {
        real = realpathSync(real);
      } catch {
        // A link to nowhere: leave it to fail when started.
      }
      if (!found.has(real)) found.set(real, { command: join(dir, name), path: `${dir}${delimiter}${dirname(process.execPath)}${delimiter}${process.env.PATH ?? ''}` });
    }
  }
  if (found.size || process.platform === 'win32') return [...found.values()];
  const asked = spawnSync(process.env.SHELL || '/bin/sh', ['-lic', 'printf "\\n%s\\n%s\\n" "$(command -v hs)" "$PATH"'], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] });
  const [command, path] = (asked.stdout ?? '').trim().split('\n').slice(-2);
  return command && isAbsolute(command) && existsSync(command) ? [{ command, path: path ?? process.env.PATH }] : [];
}

/**
 * How to start `hs`: a .cmd file only runs through a shell on Windows. Every argument given is fixed or digits.
 * The settings that point the CLI at a config of the user's own choosing are left out: signing in with one set, and
 * no config in the usual place, empties the file it names (seen in CLI 8.21).
 */
const hsCommand = (hs, args, options) => {
  const shell = process.platform === 'win32';
  const { HUBSPOT_CONFIG_PATH: _path, USE_ENVIRONMENT_HUBSPOT_CONFIG: _use, ...env } = process.env;
  return [shell ? `"${hs.command}"` : hs.command, args, { env: { ...env, PATH: hs.path }, shell, ...options }];
};

/** A version as [major, minor, patch]: a line that is only a version if there is one, else the first one named. */
export function parseVersion(text) {
  const m = /^\s*v?(\d+)\.(\d+)\.(\d+)\s*$/m.exec(text ?? '') ?? /(\d+)\.(\d+)\.(\d+)/.exec(text ?? '');
  return m ? m.slice(1, 4).map(Number) : null;
}
export const olderThan = (version, least) => {
  for (let i = 0; i < 3; i++) if (version[i] !== least[i]) return version[i] < least[i];
  return false;
};
/** HubSpot's CLI gets the key from its page in the browser since 8.9.0. Before that it asks for it at a prompt. */
const BROWSER_SIGN_IN = [8, 9, 0];
const UPDATE_CLI = 'npm install -g @hubspot/cli@latest';

const versions = new Map();
function hsVersion(hs, cwd) {
  if (!versions.has(hs.command)) {
    const asked = spawnSync(...hsCommand(hs, ['--version'], { cwd, encoding: 'utf8', timeout: 15_000, stdio: ['ignore', 'pipe', 'pipe'] }));
    versions.set(hs.command, parseVersion(`${asked.stdout ?? ''}\n${asked.stderr ?? ''}`));
  }
  return versions.get(hs.command);
}

/** The old-style config file the CLI would find from a folder: it looks in that folder and every one above it. */
export function oldConfigAbove(dir) {
  for (let d = dir; ; d = dirname(d)) {
    for (const name of ['hubspot.config.yml', 'hubspot.config.yaml']) if (existsSync(join(d, name))) return join(d, name);
    if (dirname(d) === d) return null;
  }
}

/**
 * Where to run the CLI. Started in or below a folder with an old-style config file, such as the home folder of
 * someone who has used the CLI for years, it stops to ask about moving that file. With nobody there to answer, it
 * gives up before it opens the browser. `oldConfig` is set when no folder clear of one could be found.
 */
export function quietFolder() {
  const mine = `trading-cards-hs-${process.platform === 'win32' ? 'cli' : userInfo().uid}`;
  const places =
    process.platform === 'win32'
      ? [join(tmpdir(), mine), join(process.env.PUBLIC || 'C:\\Users\\Public', mine), join(process.env.ProgramData || 'C:\\ProgramData', mine)]
      : [join(tmpdir(), mine), join('/tmp', mine)];
  for (const place of places) {
    try {
      mkdirSync(place, { recursive: true, mode: 0o700 });
      const made = lstatSync(place);
      // Ours alone: the CLI reads what it finds in the folder it starts in.
      if (!made.isDirectory() || (process.platform !== 'win32' && (made.uid !== userInfo().uid || made.mode & 0o022))) continue;
      const dir = realpathSync(place);
      if (!oldConfigAbove(dir)) return { dir, oldConfig: null };
    } catch {
      // Not a folder we can use. Try the next.
    }
  }
  return { dir: homedir(), oldConfig: oldConfigAbove(homedir()) };
}

/**
 * The old-style config file this computer's CLI still runs on, if it does. A config in the new place always wins;
 * only without one does the CLI fall back to an old-style file, and then it will not sign in until that is moved.
 */
export function oldConfigInUse(home = homedir()) {
  return existsSync(join(home, '.hscli', 'config.yml')) ? null : oldConfigAbove(home);
}

/**
 * Have the CLI move its old-style config to the new place, as it would for the user at a prompt: every account is
 * kept, and the old file stays beside it as archived.hubspot.config.yml. Returns what the CLI said if it did not.
 */
function moveOldConfig(hs) {
  const ran = spawnSync(...hsCommand(hs, ['config', 'migrate'], { cwd: homedir(), input: 'y\n', encoding: 'utf8', timeout: 60_000, stdio: ['pipe', 'pipe', 'pipe'] }));
  return oldConfigInUse() ? `${ran.stdout ?? ''}\n${ran.stderr ?? ''}` : null;
}

/** The address of HubSpot's Connect to CLI page, as the CLI prints it when it opens the browser. */
const CONNECT_PAGE = /https:\/\/[^\s"'<>\u001b\u0007]*personal-access-key[^\s"'<>\u001b\u0007]*/;

/** Which account a sign-in connected, from the CLI's accounts before and after. `changed` when its entry is new or was rewritten. */
export function connectedAccount(before, after, portalId) {
  const changed = test => [...after.values()].filter(a => test(before.get(a.id), a)).map(a => a.id);
  const rekeyed = changed((b, a) => !b || b.key !== a.key);
  const touched = changed((b, a) => !b || b.key !== a.key || b.print !== a.print);
  if (portalId) return { id: after.has(portalId) ? portalId : null, changed: touched.includes(portalId) };
  const id = rekeyed.length === 1 ? rekeyed[0] : touched.length === 1 ? touched[0] : null;
  return { id, changed: id !== null };
}

/** Why a sign-in did not finish, from what the CLI printed, with what to do next. It never sends anyone off to run the CLI themselves. */
const plain = output =>
  String(output ?? '')
    .replace(/\u001b\][^\u0007]*\u0007/g, '')
    .replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '')
    .replace(/[A-Za-z0-9_+/=-]{32,}/g, '…');
/** The line of the CLI's output that says what went wrong, quoted, or nothing. Anything long enough to be a key is cut. */
const complaint = output => {
  const line = plain(output)
    .split(/\r?\n/)
    .map(l => l.trim())
    .find(l => /error|fail|unable|cannot|denied|invalid|expired/i.test(l) && !/unsettled top-level await/i.test(l));
  return line ? ` HubSpot's CLI said: "${line.slice(0, 200)}".` : '';
};

export function whyNot(output, base) {
  const said = plain(output);
  const elsewhere = `the user can add the portal in the browser instead: ${base}/portals`;
  if (/(Migrate|Merge) the deprecated config/i.test(said)) {
    return `HubSpot's CLI stopped to ask about moving an old config file (hubspot.config.yml), and there is nobody here for it to ask. Tell the user that, and that ${elsewhere}`;
  }
  if (/Unknown arguments?|Enter your personal access key|Open HubSpot to copy your personal access key/i.test(said)) {
    return `The HubSpot CLI on this computer is too old to sign in from here. With the user's OK, update it yourself with: ${UPDATE_CLI}. Then call add_portal again. Or ${elsewhere}`;
  }
  return `HubSpot sign-in did not finish.${complaint(output)} Call add_portal again to open HubSpot's page once more. If it keeps happening, ${elsewhere}`;
}

/** HubSpot's CLI tidies up when asked to stop but does not leave, so it is asked and then made to. */
function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode) return;
  if (process.platform === 'win32') return void spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }).on('error', () => undefined);
  child.kill('SIGTERM');
  setTimeout(() => child.exitCode === null && !child.signalCode && child.kill('SIGKILL'), 1500).unref();
}

/** HubSpot's own "Connect to CLI" page, under way. One at a time, and asking again waits for the same one. */
let connecting = null;

function startHubSpotConnect(portalId, mayMoveOldConfig) {
  const all = findAllHs();
  if (!all.length) {
    throw new Say(
      `The HubSpot CLI is not installed on this computer, and adding a portal uses it to sign in to HubSpot. With the user's OK, install it with: npm install -g @hubspot/cli. Then call add_portal again. Or they can add the portal in the browser instead: ${BASE}/portals`,
    );
  }
  const { dir, oldConfig } = quietFolder();
  if (oldConfig) {
    throw new Say(
      `HubSpot's CLI would stop to ask about moving an old config file (${oldConfig}), and there is nobody here for it to ask. Tell the user that, and that they can add the portal in the browser instead: ${BASE}/portals`,
    );
  }
  // A computer can have several, one from Homebrew and one from npm say: use the first that is new enough.
  const able = v => !v || !olderThan(v, BROWSER_SIGN_IN);
  const hs = all.find(one => able(hsVersion(one, dir)));
  if (!hs) {
    throw new Say(
      `The HubSpot CLI on this computer (${all.map(one => `${one.command}, version ${hsVersion(one, dir).join('.')}`).join('; ')}) is too old: signing in from here needs ${BROWSER_SIGN_IN.join('.')} or later. With the user's OK, update it yourself with: ${UPDATE_CLI}. Then call add_portal again. Or they can add the portal in the browser instead: ${BASE}/portals`,
    );
  }
  const which = `HubSpot CLI ${hsVersion(hs, dir)?.join('.') ?? 'of unknown version'} at ${hs.command}`;
  const old = oldConfigInUse();
  if (old && !mayMoveOldConfig) {
    throw new Say(
      `The HubSpot CLI on this computer keeps its accounts in an old-style file (${old}), and it will not sign in again until that file is moved to its new place (${join(homedir(), '.hscli', 'config.yml')}). Ask the user whether to move it now: HubSpot's CLI does the move itself, keeps every account, and leaves the old file beside it as archived.hubspot.config.yml. On their yes, call add_portal again with move_old_config true. Or they can add the portal in the browser instead: ${BASE}/portals`,
    );
  }
  if (old) {
    const said = moveOldConfig(hs);
    if (said !== null) throw new Say(`HubSpot's CLI did not move its old config file (${old}), and nothing was changed.${complaint(said)} The user can add the portal in the browser instead: ${BASE}/portals (${which})`);
  }
  // No --json: the CLI only knows it for this command since 8.17, and with it the page's address is not printed.
  const args = ['account', 'auth', '--use-default-name', 'true', '--default', 'false', ...(portalId ? ['--account', portalId] : [])];
  const before = cliAccounts();
  const attempt = { portalId, child: null, done: null, url: null };
  attempt.done = new Promise((settle, fail) => {
    const child = spawn(...hsCommand(hs, args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] }));
    attempt.child = child;
    let output = '';
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', chunk => {
        output = (output + chunk).slice(-20_000);
        attempt.url ??= CONNECT_PAGE.exec(output)?.[0] ?? null;
      });
    }
    const timer = setTimeout(() => stop(child), OPEN_MS);
    child.on('error', () => fail(new Say(`The HubSpot CLI could not be started (${which}). Call add_portal again, or the user can add the portal in the browser instead: ${BASE}/portals`)));
    child.on('close', code => {
      clearTimeout(timer);
      const after = cliAccounts();
      const { id, changed } = connectedAccount(before, after, portalId);
      // The CLI can end badly after it has saved the key, so a saved key counts whatever it says.
      if (id && (code === 0 || changed)) return void settle(after.get(id));
      if (code === 0 && portalId) return void fail(new Say(`HubSpot connected a different account, not ${portalId}. Call add_portal again and have the user choose ${portalId} on HubSpot's page.`));
      if (code === 0) return void fail(new Say("HubSpot connected, but its CLI did not say which portal. Ask the user for the portal's Hub ID, or find it with list_cli_accounts, then call add_portal with that portal_id."));
      fail(new Say(`${whyNot(output, BASE)} (${which})`));
    });
  });
  attempt.done.catch(() => undefined).finally(() => {
    if (connecting === attempt) connecting = null;
  });
  return attempt;
}

async function connectHubSpot(portalId, mayMoveOldConfig) {
  if (connecting && connecting.portalId !== portalId) {
    stop(connecting.child);
    connecting = null;
  }
  connecting ??= startHubSpotConnect(portalId, mayMoveOldConfig);
  const attempt = connecting;
  const account = await within(attempt.done, PATIENCE_MS);
  if (account === WAITING) {
    const link = attempt.url ? ` If no page opened, give them this link to open instead: ${attempt.url}` : '';
    throw new Say(`Waiting for the user in the browser. HubSpot's Connect to CLI page should have opened: ask them to choose the portal and finish there, then make the same add_portal call again.${link}`);
  }
  return account;
}

// ── Uploading a project ────────────────────────────────────────────────────
const SKIP_DIRS = new Set(['node_modules', '.git', '__MACOSX', '.venv', '__pycache__']);
/** Files that hold keys never leave the machine, whatever the server would say about them. */
const KEY_FILE = /^(hubspot\.config\.ya?ml|\.hsaccount|\.env(\..+)?|\.npmrc|credentials\.json|.+\.(pem|key|p12|pfx))$/i;
const UPLOAD_MAX = 50 * 1024 * 1024;

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = bytes => {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** A plain zip of `files` ({ name, data }). */
export function zip(files) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const { name, data } of files) {
    const path = Buffer.from(name, 'utf8');
    const packed = deflateRawSync(data);
    // Shared by the two headers: UTF-8 names, deflate, 1 January 1980, checksum, sizes, name length.
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x0800, 2);
    common.writeUInt16LE(8, 4);
    common.writeUInt16LE(0x21, 8);
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(packed.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(path.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), common, path]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    directory.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), common, tail, path]));
    parts.push(local, packed);
    offset += local.length + packed.length;
  }
  const listing = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1');
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(listing.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, listing, end]);
}

function projectFiles(root) {
  const files = [];
  const leftOut = [];
  let size = 0;
  const walk = (dir, prefix) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      const inside = prefix + name;
      const stat = lstatSync(path);
      if (stat.isSymbolicLink()) leftOut.push(inside);
      else if (stat.isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(path, `${inside}/`);
      } else if (KEY_FILE.test(name)) leftOut.push(inside);
      else if (stat.isFile() && name !== '.DS_Store') {
        size += stat.size;
        if (size > UPLOAD_MAX * 2 || files.length >= 5000) throw new Say('That folder is too large to be an app project. Check the path, or remove files the app does not need.');
        files.push({ name: inside, data: readFileSync(path) });
      }
    }
  };
  walk(root, '');
  return { files, leftOut };
}

// ── This machine's tools ───────────────────────────────────────────────────
const empty = { type: 'object', properties: {}, additionalProperties: false };
const LOCAL = {
  sign_in: {
    title: 'Sign in to Trading Cards',
    description: "Connect this computer to the user's Trading Cards account through their browser, or say who is signed in. Other tools do this by themselves when needed, so call it only when the user asks or to check.",
    inputSchema: empty,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    run: async () => {
      const me = await asUser(token => http('GET', '/api/agent/me', { token }));
      return { signed_in_as: me.email, server: BASE, plugin_version: VERSION };
    },
  },
  sign_out: {
    title: 'Sign out of Trading Cards',
    description: "Disconnect this computer from Trading Cards. Nothing in the account or in any portal changes.",
    inputSchema: empty,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    run: async () => {
      const token = storedToken();
      if (!token) return { message: 'Already signed out.' };
      await http('DELETE', '/api/agent/token', { token }).catch(error => {
        if (!(error instanceof Refused) || error.status !== 401) throw error;
      });
      forgetToken();
      return { message: 'Signed out on this computer.' };
    },
  },
  list_cli_accounts: {
    title: 'List HubSpot CLI accounts',
    description: "The HubSpot accounts this computer's HubSpot CLI is signed in to, by name and ID. Any of them can be added to Trading Cards with add_portal straight away, without opening a browser.",
    inputSchema: empty,
    annotations: { readOnlyHint: true, openWorldHint: false },
    run: async () => ({ accounts: [...cliAccounts().values()].map(({ id, name, type }) => ({ portal_id: id, name, ...(type ? { type } : {}) })) }),
  },
  add_portal: {
    title: 'Add a portal',
    description:
      "Confirm the Hub ID and any key replacement first. Add a portal through the HubSpot CLI and send the selected key directly to Trading Cards. Installing TC-Snapshots requires temporary deploy permission. Once granted, retry connect_portal only. Give portal_id when known; if the CLI already has that account no browser step is needed. Without it, HubSpot's page opens for the user to choose a portal. If it answers that it is waiting, pass on the link it gives in case no page opened, then call again. Never ask the user for a key, and never ask them to run the HubSpot CLI themselves. Returns a job_id to follow with check_job when an install was started.",
    inputSchema: {
      type: 'object',
      properties: {
        portal_id: { type: 'string', pattern: '^\\d{4,12}$', description: "The portal's numeric HubSpot ID (Hub ID)." },
        name: { type: 'string', maxLength: 80, description: "What to call it in Trading Cards. Defaults to the portal's own name." },
        reconnect: { type: 'boolean', description: "Get a new key from HubSpot even if the CLI has one. Use when Trading Cards says the key was refused or is missing access." },
        move_old_config: { type: 'boolean', description: "Let HubSpot's CLI move its old-style config file to its new place before signing in. Only when add_portal has said this is needed and the user has said yes." },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    run: async ({ portal_id, name, reconnect, move_old_config }) => {
      const wanted = portal_id === undefined ? undefined : String(portal_id);
      if (wanted !== undefined && !/^\d{4,12}$/.test(wanted)) throw new Say('portal_id is the number HubSpot calls the Hub ID, such as 12345678.');
      // Trading Cards first, so the user is never sent through HubSpot's page only to be stopped afterwards.
      await asUser(token => http('GET', '/api/agent/me', { token }));
      const account = (!reconnect && !connecting && wanted && cliAccounts().get(wanted)) || (await connectHubSpot(wanted, move_old_config === true));
      const portal = await asUser(token => http('PUT', `/api/agent/portals/${account.id}`, { token, json: { name: name || account.name, pak: account.key } })).catch(error => {
        if (error instanceof Refused && error.status === 400 && !reconnect) throw new Say(`${error.message} To get a new key from HubSpot, call add_portal again with portal_id ${account.id} and reconnect true.`);
        throw error;
      });
      const result = await hostedTool('connect_portal', { portal_id: String(portal.id) });
      const note = { type: 'text', text: `${portal.added ? `Added ${portal.name} (${portal.id}) to Trading Cards.` : `Updated the key for ${portal.name} (${portal.id}).`}` };
      if (result.isError && result.content.some(part => part.text?.includes('15 minutes'))) {
        note.text += ` Open ${BASE}/portals/${portal.id} and allow Deploy apps and themes for 15 minutes. Then call connect_portal for ${portal.id}. Do not repeat add_portal, which would replace the key again.`;
      }
      return { ...result, content: [note, ...result.content] };
    },
  },
  upload_app: {
    title: 'Upload an app or theme',
    description:
      "Save a HubSpot app project or website theme from a folder on this computer to the user's Trading Cards library, privately: new the first time, then a new version of it. The folder is the one containing hsproject.json for an app, or theme.json for a theme. Dependencies, git history and files that hold keys are left out. Then deploy it with deploy_app, share it with share_app, or put it in a recipe.",
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Absolute path of the project or theme folder.' },
        app_id: { type: 'string', description: 'The app or theme this is a new version of. Usually not needed: it is recognised by its project name or theme folder.' },
        theme_folder: { type: 'string', maxLength: 80, description: "Themes only: the Design Manager folder it deploys into. Defaults to this folder's name. Use the name the theme already has in HubSpot, if it is there." },
        version: { type: 'string', pattern: '^v?\\d+\\.\\d+\\.\\d+$', description: "Such as 1.2.0. Defaults to the version in the project's tc-config.json when it has one, which must then be raised for each upload, or else to the next one." },
        changelog: { type: 'string', maxLength: 2000, description: 'What changed, in a sentence or two.' },
      },
      required: ['path'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    run: async ({ path, app_id, theme_folder, version, changelog }) => {
      if (typeof path !== 'string' || !path) throw new Say('Give the path of the project folder.');
      const root = resolve(path.replace(/^~(?=$|[\\/])/, homedir()));
      const theme = !existsSync(join(root, 'hsproject.json'));
      if (theme && !existsSync(join(root, 'theme.json'))) throw new Say(`There is no hsproject.json or theme.json in ${root}. Give the folder of a HubSpot project or website theme.`);
      const { files, leftOut } = projectFiles(root);
      const bundle = zip(files);
      if (bundle.length > UPLOAD_MAX) throw new Say('The folder is over the 50 MB limit, even zipped. Remove files it does not need.');
      const query = new URLSearchParams({ ...(theme ? { folder: theme_folder || basename(root) } : {}), ...(version ? { version } : {}), ...(changelog ? { changelog } : {}) });
      const route = app_id ? `/api/listings/${encodeURIComponent(app_id)}/versions` : '/api/listings/versions';
      const saved = await asUser(token => http('POST', `${route}?${query}`, { token, bytes: bundle })).catch(error => {
        const failed = error instanceof Refused && error.body?.checks?.filter(c => !c.ok);
        if (failed?.length) throw new Say(`${error.message}\n${failed.map(c => `- ${c.finding}`).join('\n')}`);
        throw error;
      });
      return {
        app_id: saved.app.id,
        kind: saved.app.kind ?? 'app',
        name: saved.app.name,
        version: saved.version,
        files: files.length,
        ...(leftOut.length ? { left_out: leftOut } : {}),
        warnings: (saved.checks ?? []).filter(c => !c.ok).map(c => c.finding),
        url: `${BASE}/apps/${saved.app.id}`,
        folder: basename(root),
      };
    },
  },
};

const LOCAL_INSTRUCTIONS = `

On this computer:
- Confirm the portal ID before add_portal. If the key was saved and installation needs permission, link to the portal and resume with connect_portal. Keys go straight from the HubSpot CLI to Trading Cards: never ask for, read out or open a file containing a Personal Access Key or token.
- upload_app saves an app project or website theme folder to the library.
- The first call may open the browser for the user to approve. If a tool says it is waiting for them, tell them what to click, give them the link from the message in case no page opened, then call it again.
- Do not send the user off to run commands. If the HubSpot CLI needs installing or updating, offer to run the command yourself.`;

// ── MCP over standard input and output ─────────────────────────────────────
const send = message => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
const text = (value, isError = false) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }], ...(isError ? { isError } : {}) });

async function callTool({ name, arguments: args = {} }) {
  try {
    if (!Object.hasOwn(LOCAL, name)) return await hostedTool(name, args);
    const result = await LOCAL[name].run(args ?? {});
    return Array.isArray(result?.content) ? result : text(result);
  } catch (error) {
    if (error instanceof Say) return text(error.message, true);
    console.error(error);
    return text('Something went wrong in the Trading Cards plugin. Try again.', true);
  }
}

async function handle({ id, method, params }) {
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'].includes(params?.protocolVersion) ? params.protocolVersion : '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'trading-cards', title: 'Trading Cards', version: VERSION },
        instructions: (await hosted()).instructions + LOCAL_INSTRUCTIONS,
      };
    case 'ping':
      return {};
    case 'tools/list': {
      const mine = Object.entries(LOCAL).map(([name, { run: _run, ...tool }]) => ({ name, ...tool }));
      return { tools: [...mine, ...(await hosted()).tools.filter(t => !Object.hasOwn(LOCAL, t.name))] };
    }
    case 'tools/call':
      return callTool(params ?? {});
    default:
      if (id !== undefined) throw Object.assign(new Error(`Unknown method: ${method}`), { code: -32601 });
      return null;
  }
}

function main() {
  let open = 0;
  let ended = false;
  // The full tools/list is larger than a pipe buffer. A client can close its
  // input immediately after a request, so flush queued replies before exiting.
  const finish = () => process.stdout.write('', () => process.exit(0));
  const leave = () => {
    const child = connecting?.child;
    if (!child || child.exitCode !== null || child.signalCode) return finish();
    // Left to itself the CLI would wait for the browser for ever.
    stop(child);
    child.on('close', finish);
    setTimeout(finish, 2500);
  };
  createInterface({ input: process.stdin })
    .on('line', line => {
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        return;
      }
      if (!message?.method) return;
      open++;
      handle(message)
        .then(
          result => message.id !== undefined && send({ id: message.id, result }),
          error => message.id !== undefined && send({ id: message.id, error: { code: error.code ?? -32603, message: error.message } }),
        )
        .finally(() => {
          open--;
          if (ended && open === 0) leave();
        });
    })
    .on('close', () => {
      ended = true;
      if (open === 0) leave();
      // The assistant has gone; nobody is left to answer a step that waits for the user.
      setTimeout(leave, 6500);
    });
}

// Compared as real paths: plugins are often installed through a link.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) main();
