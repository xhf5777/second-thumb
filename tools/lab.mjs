import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, copyFileSync, lstatSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const release = join(root, 'pack');
export const ref = 'xhf5777/second-thumb@1.0.0';
export const cards = {
  "before-first-move": "pending capture released before first move",
  "capture-transfer": "drag lostpointercapture transferred",
  "shared-pad": "same button two fingers released",
  "split-release": "other pad release independent",
  "interrupted-stream": "pointercancel interrupted gesture",
  "focus-reset": "blur hidden stuck controls",
  "held-key": "keyboard touch overlap repeat",
  "capture-refused": "setpointercapture failed request"
};
export const read = file => readFileSync(file, 'utf8');
export const json = file => JSON.parse(read(file));
export const writeJSON = (file, obj) => writeFileSync(file, JSON.stringify(obj, null, 2) + '\n');
export const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const bin = {
  cli: 'cli/bin/knolo.mjs',
  box: 'box/bin/knolo-box.mjs',
  mcp: 'mcp/bin/knolo-mcp.mjs',
};
const run = (name, args) => [join(root, 'node_modules/@knolo', bin[name]), ...args];
function options(home) {
  const env = { HOME: home, USERPROFILE: home, LANG: 'C', TZ: 'UTC', NO_COLOR: '1' };
  for (const k of ['SystemRoot', 'WINDIR', 'PATH']) {
    if (process.env[k]) env[k] = process.env[k];
  }
  for (const k of ['TMP', 'TEMP', 'TMPDIR', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME', 'APPDATA', 'LOCALAPPDATA']) env[k] = home;
  return { cwd: home, env, windowsHide: true };
}
export function tool(home, name, ...args) {
  const p = spawnSync(process.execPath, run(name, args), { ...options(home), encoding: 'utf8', timeout: 60_000 });
  if (p.error) throw p.error;
  if (p.status !== 0) throw new Error(name + ' ' + args[0] + ' failed\n' + (p.stderr || p.stdout).trim());
  return p.stdout.trim();
}
export async function temporary(work) {
  const scratch = mkdtempSync(join(tmpdir(), 'two-pads-'));
  try { return await work(scratch); }
  finally { rmSync(scratch, { recursive: true, force: true }); }
}

// Only the eight named, regular text files can enter the publisher's tree.
export function build(home) {
  const skills = join(home, 'skills');
  const managed = join(home, 'managed-skills');
  const config = join(home, 'box.config.json');
  const output = join(home, 'export');
  for (const dir of [skills, managed, output]) mkdirSync(dir);
  const src = join(root, 'skills');
  assert(lstatSync(src).isDirectory());
  const sources = {};
  for (const key of Object.keys(cards).sort()) {
    const dir = join(src, key), f = join(dir, 'SKILL.md');
    assert(lstatSync(dir).isDirectory() && lstatSync(f).isFile());
    assert.match(read(f), /^# [^\n]+\n/u);
    assert.equal(read(f).match(/^#/gm).length, 1);
    assert(read(f).split('\n').length < 80);
    assert(read(f).includes('examples/' + key + '.json'));
    sources[key] = hash(f);
    mkdirSync(join(skills, key));
    copyFileSync(f, join(skills, key, 'SKILL.md'));
  }
  tool(home, 'box', 'init', '--config', config, '--skills', skills, '--managed-skills', managed, '--agent', 'publisher');
  tool(home, 'box', 'build', '--config', config);
  const box = join(home, '.knolo', 'box');
  const pins = json(join(box, 'pins.json'));
  assert.deepEqual(Object.keys(pins.scopes), ['skills']);
  const { sha256, stateRoot } = pins.scopes.skills;
  tool(home, 'box', 'export', '--config', config, '--out', output, '--license', 'Apache-2.0');
  const file = join(output, 'skills.v5');
  assert.equal(hash(file), sha256);
  assert.equal(hash(join(box, 'skills.v5')), sha256);
  tool(home, 'cli', 'verify', file);
  assert(!readFileSync(file).includes(Buffer.from(home)));
  return { file, policy: join(box, 'policy.json'), pin: { ref, sha256, stateRoot, sources } };
}

export function mount(home, dir, pin) {
  const image = join(home, 'skills.v5');
  const policy = join(home, 'policy.json');
  const config = join(home, 'reader.json');
  const audit = join(home, 'audit');
  mkdirSync(audit);
  copyFileSync(join(dir, 'skills.v5'), image);
  copyFileSync(join(dir, 'policy.json'), policy);
  assert.equal(hash(image), pin.sha256);
  tool(home, 'cli', 'verify', image);
  tool(home, 'cli', 'mount', 'add', 'sha256:' + pin.sha256, '--path', image,
    '--policy', policy, '--config', config, '--id', 'skills', '--agent', 'second-thumb', '--audit-dir', audit);
  return config;
}

// One read-only MCP server for the lifetime of this call. No listener or model.
export async function withReader(home, config, work) {
  const child = spawn(process.execPath, run('mcp', ['--config', config]), { ...options(home), stdio: 'pipe' });
  const closed = once(child, 'close');
  let error = '';
  child.stderr.setEncoding('utf8').on('data', s => { error = (error + s).slice(-2048); });
  const lines = createInterface({ input: child.stdout });
  const iter = lines[Symbol.asyncIterator]();
  const send = msg => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
  let seq = 0;
  const request = async (method, params) => {
    const id = ++seq;
    const timeout = setTimeout(() => child.kill(), 25_000);
    try {
      send({ id, method, params });
      for (;;) {
        const { value, done } = await iter.next();
        assert(!done, 'MCP stopped during ' + method + '. ' + error);
        const msg = JSON.parse(value);
        if (msg.id !== id) continue;
        assert(!msg.error, JSON.stringify(msg.error));
        return msg.result;
      }
    } finally { clearTimeout(timeout); }
  };
  try {
    const protocolVersion = '2025-11-25';
    const handshake = await request('initialize', {
      protocolVersion, capabilities: {}, clientInfo: { name: 'second-thumb', version: '1.0.0' },
    });
    assert.equal(handshake.protocolVersion, protocolVersion);
    send({ method: 'notifications/initialized' });
    const call = async (name, args = {}) => {
      const result = await request('tools/call', { name, arguments: args });
      if (result.isError) throw new Error(name + ': ' + result.content[0].text);
      return result.structuredContent ?? JSON.parse(result.content[0].text);
    };
    return await work(call);
  } finally {
    child.stdin.end();
    const kill = setTimeout(() => child.kill(), 1500);
    try { await closed; } finally { clearTimeout(kill); lines.close(); }
  }
}
