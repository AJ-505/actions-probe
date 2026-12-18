import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { withKey } from '../../src/setup/opencode-auth.ts';
import {
  ensureGroqProvider,
  ensureNimProvider,
  opencodeConfigPath,
  withGroqProvider,
  withNimProvider,
} from '../../src/setup/opencode-config.ts';
import { installPlan, opencodeDownloadUrl } from '../../src/setup/install.ts';
import { checkKey, providerById, type Provider } from '../../src/setup/providers.ts';
import { AGENT_TOOLS, agentById, agentInstallPlan } from '../../src/setup/agents.ts';
import {
  SHELL_BEGIN,
  SHELL_BLOCK,
  applyShellBlock,
  ensureShellAliases,
} from '../../src/setup/shell.ts';
import { laneReadiness, onPath, resolveCommand } from '../../src/setup/readiness.ts';
import { loadCatalog } from '../../src/state/catalog.ts';
import { resolvePaths } from '../../src/state/paths.ts';

const root = mkdtempSync(join(tmpdir(), 'freecode-setup-'));
after(() => rmSync(root, { recursive: true, force: true }));

test('withNimProvider creates a complete nvidia block and is idempotent', () => {
  const created = withNimProvider({ permission: { '*': 'allow' } });
  assert.ok(created.ok);
  assert.equal(created.value.changed, true);
  const provider = (created.value.value.provider as Record<string, Record<string, unknown>>).nvidia;
  assert.ok(provider !== undefined);
  assert.equal(provider.npm, '@ai-sdk/openai-compatible');
  assert.equal(
    (provider.options as Record<string, unknown>).baseURL,
    'https://integrate.api.nvidia.com/v1',
  );
  assert.ok(Object.hasOwn(provider.models as Record<string, unknown>, 'moonshotai/kimi-k3.1-pro'));
  const again = withNimProvider(created.value.value);
  assert.ok(again.ok);
  assert.equal(again.value.changed, false);
});

test('withNimProvider keeps existing providers, models, and custom fields', () => {
  const existing = {
    provider: {
      nvidia: {
        name: 'My NIM',
        options: { baseURL: 'https://example.invalid/v1', timeout: 5 },
        models: { 'moonshotai/kimi-k3.1-pro': { name: 'Custom Kimi' } },
      },
      other: { name: 'Other' },
    },
    mcp: { x: { type: 'remote' } },
  };
  const merged = withNimProvider(existing);
  assert.ok(merged.ok);
  assert.equal(merged.value.changed, true);
  const providers = merged.value.value.provider as Record<string, Record<string, unknown>>;
  assert.deepEqual(providers.other, { name: 'Other' });
  assert.equal(providers.nvidia?.name, 'My NIM');
  assert.deepEqual(providers.nvidia?.options, {
    baseURL: 'https://example.invalid/v1',
    timeout: 5,
  });
  const models = providers.nvidia?.models as Record<string, { name: string }>;
  assert.equal(models['moonshotai/kimi-k3.1-pro']?.name, 'Custom Kimi');
  assert.ok(Object.hasOwn(models, 'z-ai/glm-5.3-flash'));
  assert.deepEqual(merged.value.value.mcp, existing.mcp);
});

test('withNimProvider rejects malformed config shapes', () => {
  assert.equal(withNimProvider([]).ok, false);
  assert.equal(withNimProvider({ provider: [] }).ok, false);
  assert.equal(withNimProvider({ provider: { nvidia: 'x' } }).ok, false);
  assert.equal(withNimProvider({ provider: { nvidia: { models: [] } } }).ok, false);
});

test('withGroqProvider adds only the allowlisted free Qwen model and is idempotent', () => {
  const created = withGroqProvider({});
  assert.ok(created.ok);
  if (!created.ok) return;
  assert.equal(created.value.changed, true);
  const provider = (created.value.value.provider as Record<string, Record<string, unknown>>).groq;
  assert.ok(provider !== undefined);
  assert.equal(provider.npm, '@ai-sdk/openai-compatible');
  assert.equal(
    (provider.options as Record<string, unknown>).baseURL,
    'https://api.groq.com/openai/v1',
  );
  const models = provider.models as Record<string, unknown>;
  assert.deepEqual(Object.keys(models), [
    'qwen/qwen3.8-27b',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
  ]);
  const again = withGroqProvider(created.value.value);
  assert.ok(again.ok);
  if (again.ok) assert.equal(again.value.changed, false);
});

test('ensureGroqProvider writes the Groq block and keeps the existing config', () => {
  const home = join(root, 'groq-home');
  const env = { HOME: home, XDG_CONFIG_HOME: join(home, 'config') };
  const path = opencodeConfigPath(env);
  mkdirSync(join(home, 'config', 'opencode'), { recursive: true });
  writeFileSync(path, JSON.stringify({ theme: 'dark' }));
  const result = ensureGroqProvider(env);
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.value.changed, true);
  assert.equal(result.value.backup, `${path}.bak-freecode`);
  const saved = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  assert.equal(saved.theme, 'dark');
});

test('ensureNimProvider writes once, makes one backup, and leaves unrelated files alone', () => {
  const home = join(root, 'nim-home');
  const env = { HOME: home, XDG_CONFIG_HOME: join(home, 'config') };
  const path = opencodeConfigPath(env);
  mkdirSync(join(home, 'config', 'opencode'), { recursive: true });
  writeFileSync(path, JSON.stringify({ theme: 'dark' }));
  const first = ensureNimProvider(env);
  assert.ok(first.ok);
  if (!first.ok) return;
  assert.equal(first.value.changed, true);
  assert.equal(first.value.backup, `${path}.bak-freecode`);
  assert.ok(existsSync(`${path}.bak-freecode`));
  const backupText = readFileSync(`${path}.bak-freecode`, 'utf8');
  assert.equal(backupText, JSON.stringify({ theme: 'dark' }));
  const saved = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  assert.equal(saved.theme, 'dark');
  const second = ensureNimProvider(env);
  assert.ok(second.ok);
  if (!second.ok) return;
  assert.equal(second.value.changed, false);
  assert.equal(second.value.backup, null);
});

test('ensureNimProvider creates a missing config file', () => {
  const home = join(root, 'nim-fresh');
  const result = ensureNimProvider({ HOME: home, XDG_CONFIG_HOME: join(home, 'config') });
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.value.changed, true);
  assert.equal(result.value.backup, null);
  assert.ok(existsSync(result.value.path));
});

test('withKey deactivates the old credential for the same integration only', () => {
  const existing = [
    {
      id: 'cred_a',
      integrationID: 'nvidia',
      label: 'NVIDIA NIM',
      active: true,
      value: { type: 'key', key: 'old' },
    },
    {
      id: 'cred_b',
      integrationID: 'openrouter',
      label: 'OpenRouter',
      active: true,
      value: { type: 'key', key: 'keep' },
    },
  ];
  const next = withKey(existing, 'nvidia', 'NVIDIA NIM', 'new-key');
  assert.equal(next.length, 3);
  assert.equal(next[0]?.active, false);
  assert.equal(next[1]?.active, true);
  const added = next[2];
  assert.ok(added !== undefined);
  assert.equal(added.integrationID, 'nvidia');
  assert.equal(added.active, true);
  assert.deepEqual(added.value, { type: 'key', key: 'new-key' });
  assert.match(added.id, /^cred_[a-f0-9]{24}$/u);
});

test('installPlan picks a package-manager-free command per platform', () => {
  const linux = installPlan('linux', 'x64');
  assert.equal(linux.command, 'bash');
  assert.match(linux.display, /opencode\.ai\/v2\/install/u);
  const windows = installPlan('win32', 'x64');
  assert.equal(windows.command, 'powershell');
  assert.match(windows.args.join(' '), /opencode-windows-x64\.zip/u);
  assert.match(opencodeDownloadUrl('darwin', 'arm64'), /darwin-arm64\.zip$/u);
  assert.match(opencodeDownloadUrl('win32', 'arm64'), /windows-arm64\.zip$/u);
  assert.match(opencodeDownloadUrl('linux', 'arm64'), /linux-arm64\.tar\.gz$/u);
});

test('resolveCommand finds an agent in ~/.opencode/bin even when PATH misses it', () => {
  const home = join(root, 'bin-home');
  const bin = join(home, '.opencode', 'bin');
  mkdirSync(bin, { recursive: true });
  const file = join(bin, 'opencode');
  writeFileSync(file, '#!/bin/sh\necho test\n');
  chmodSync(file, 0o755);
  const env = { HOME: home, PATH: '/usr/bin:/bin' };
  assert.equal(resolveCommand('opencode', env), file);
  assert.equal(onPath('opencode', env), true);
  assert.equal(resolveCommand('no-such-agent-freecode', env), null);
});

test('checkKey validates shape, accepts good keys, and rejects refused ones', async () => {
  let status = 200;
  let seen = '';
  const server = createServer((request, response) => {
    seen = String(request.headers.authorization ?? '');
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end('{}');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert.ok(address !== null && typeof address !== 'string');
  const base: Provider = {
    id: 'fake',
    integration: 'fake',
    label: 'Fake',
    keyPage: 'https://example.invalid',
    steps: [],
    keyPattern: /^fake-key-\d+$/u,
    check: (key) => ({
      url: `http://127.0.0.1:${address.port}/check`,
      init: { headers: { authorization: `Bearer ${key}` } },
    }),
    refused: [401, 403],
  };
  const badShape = await checkKey(base, 'nope');
  assert.equal(badShape.ok, false);
  const good = await checkKey(base, 'fake-key-123');
  assert.deepEqual(good, { ok: true, note: 'the key works' });
  assert.equal(seen, 'Bearer fake-key-123');
  status = 401;
  const refused = await checkKey(base, 'fake-key-123');
  assert.equal(refused.ok, false);
  assert.match(refused.ok ? '' : refused.why, /401/u);
  status = 429;
  const busy = await checkKey(base, 'fake-key-123');
  assert.equal(busy.ok, true);
  assert.match(busy.ok ? busy.note : '', /429/u);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  assert.ok(providerById('nim') !== null);
  const groq = providerById('groq');
  assert.ok(groq !== null);
  assert.ok(groq !== null && groq.keyPattern.test('gsk_1234567890abcdefghijklmnop'));
  assert.equal(providerById('none'), null);
});

test('keyed lanes wait for a credential check while no-account lanes do not', () => {
  const loaded = loadCatalog(resolvePaths({ HOME: '/nonexistent-freecode-home' }));
  assert.ok(loaded.ok);
  const lanes = loaded.value.lanes.lanes;
  const nim = lanes.find((lane) => lane.id === 'nim-kimi');
  const zen = lanes.find((lane) => lane.id === 'zen-deepseek');
  assert.ok(nim !== undefined && zen !== undefined);
  const unchecked = laneReadiness(nim, null, () => true);
  assert.equal(unchecked.ready, false);
  assert.match(unchecked.why, /not checked/u);
  const checked = laneReadiness(
    nim,
    { checkedAt: 1, lines: ['NVIDIA NIM  NVIDIA NIM  stored'] },
    () => true,
  );
  assert.equal(checked.ready, true);
  assert.equal(laneReadiness(zen, null, () => true).ready, true);
  assert.equal(laneReadiness(nim, null, () => false).ready, false);
});

test('groq-qwen waits for its key and a disabled lane never reports ready', () => {
  const loaded = loadCatalog(resolvePaths({ HOME: '/nonexistent-freecode-home' }));
  assert.ok(loaded.ok);
  const lanes = loaded.value.lanes.lanes;
  const groq = lanes.find((lane) => lane.id === 'groq-qwen');
  const glm = lanes.find((lane) => lane.id === 'glm-5.4');
  assert.ok(groq !== undefined && glm !== undefined);
  const waiting = laneReadiness(groq, null, () => true);
  assert.equal(waiting.ready, false);
  assert.match(waiting.why, /not checked/u);
  const missing = laneReadiness(groq, { checkedAt: 1, lines: ['NVIDIA NIM  stored'] }, () => true);
  assert.equal(missing.ready, false);
  assert.match(missing.why, /freecode setup groq/u);
  const ready = laneReadiness(groq, { checkedAt: 1, lines: ['Groq  Groq  stored'] }, () => true);
  assert.equal(ready.ready, true);
  assert.equal(laneReadiness(glm, null, () => true).ready, false);
  assert.match(laneReadiness(glm, null, () => true).why, /turned off/u);
});

test('shell alias block is idempotent, preserves user text, and backs up rc files', () => {
  const home = join(root, 'shell-home');
  const env = { HOME: home };
  const bashrc = join(home, '.bashrc');
  const zshrc = join(home, '.zshrc');
  mkdirSync(home, { recursive: true });
  writeFileSync(bashrc, 'export EDITOR=nvim');
  writeFileSync(zshrc, '# my zsh\n');
  const first = ensureShellAliases(env, 'linux');
  assert.ok(first.ok);
  if (!first.ok) return;
  assert.equal(first.value.length, 2);
  assert.ok(first.value.every((entry) => entry.changed));
  const bash = readFileSync(bashrc, 'utf8');
  assert.match(bash, /export EDITOR=nvim\n# >>> freecode >>>/u);
  assert.match(bash, /alias fcode='freecode'/u);
  assert.ok(bash.includes('$HOME/.local/bin'));
  assert.equal(readFileSync(`${bashrc}.bak-freecode`, 'utf8'), 'export EDITOR=nvim');
  assert.equal(readFileSync(zshrc, 'utf8'), `# my zsh\n${SHELL_BLOCK}\n`);
  const second = ensureShellAliases(env, 'linux');
  assert.ok(second.ok);
  if (!second.ok) return;
  assert.ok(second.value.every((entry) => !entry.changed));
  assert.equal(readFileSync(bashrc, 'utf8'), bash);
});

test('applyShellBlock updates an old managed block in place', () => {
  const old = `line one\n${SHELL_BEGIN}\nalias old='old'\n# <<< freecode <<<\nline two\n`;
  const applied = applyShellBlock(old, 'linux');
  assert.equal(applied.changed, true);
  assert.ok(applied.text.includes(SHELL_BLOCK));
  assert.ok(!applied.text.includes("alias old='old'"));
  assert.match(applied.text, /^line one\n/u);
  assert.match(applied.text, /line two\n$/u);
});

test('CLI agent install plans cover Antigravity, Grok Build, and Copilot', () => {
  assert.deepEqual(
    AGENT_TOOLS.map((tool) => tool.id),
    ['antigravity', 'grok', 'copilot'],
  );
  assert.deepEqual(
    AGENT_TOOLS.map((tool) => tool.command),
    ['agy', 'grok', 'copilot'],
  );
  const antigravity = agentById('antigravity');
  const grok = agentById('grok');
  const copilot = agentById('copilot');
  assert.ok(antigravity !== null && grok !== null && copilot !== null);
  if (antigravity === null || grok === null || copilot === null) return;
  assert.match(
    agentInstallPlan(antigravity, 'linux').display,
    /antigravity\.google\/cli\/install\.sh/u,
  );
  assert.match(agentInstallPlan(grok, 'linux').display, /x\.ai\/cli\/unified\/install\.sh/u);
  assert.match(agentInstallPlan(copilot, 'linux').display, /gh\.io\/copilot-install/u);
  assert.equal(agentInstallPlan(antigravity, 'win32').command, 'powershell');
  assert.equal(agentInstallPlan(grok, 'win32').command, 'powershell');
  assert.equal(agentInstallPlan(copilot, 'win32').command, 'winget');
  assert.equal(agentById('unknown'), null);
});
