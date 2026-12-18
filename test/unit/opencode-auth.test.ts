import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { exportCredentials, storeKey } from '../../src/setup/opencode-auth.ts';
import { activateFakeCommand, writeFakeCommand } from './fake-command.ts';

const root = mkdtempSync(join(tmpdir(), 'freecode-auth-'));
after(() => rmSync(root, { recursive: true, force: true }));

const POSIX_FAKE = [
  '#!/bin/sh',
  'if [ "$1" = "auth" ] && [ "$2" = "export" ]; then',
  '  if [ -f "$FAKE_AUTH_STORE" ]; then cat "$FAKE_AUTH_STORE"; fi',
  '  exit 0',
  'fi',
  'if [ "$1" = "auth" ] && [ "$2" = "import" ]; then',
  '  cat > "$FAKE_AUTH_STORE"',
  '  echo "Imported 1 credential"',
  '  exit 0',
  'fi',
  'exit 1',
].join('\n');

const WINDOWS_FAKE = [
  "const fs = require('node:fs');",
  "const operation = process.argv.includes('export')",
  "  ? 'export'",
  "  : process.argv.includes('import')",
  "    ? 'import'",
  "    : '';",
  "if (operation === 'export') {",
  '  const store = process.env.FAKE_AUTH_STORE;',
  "  if (store && fs.existsSync(store)) fs.writeSync(1, fs.readFileSync(store, 'utf8'));",
  '  process.exit(0);',
  '}',
  "if (operation === 'import') {",
  "  fs.writeFileSync(process.env.FAKE_AUTH_STORE, fs.readFileSync(0, 'utf8'));",
  "  fs.writeSync(1, 'Imported 1 credential\\n');",
  '  process.exit(0);',
  '}',
  'process.exit(1);',
].join('\n');

const fake = writeFakeCommand(join(root, 'bin'), 'opencode', POSIX_FAKE, WINDOWS_FAKE);

test('storeKey treats an empty auth export as no credentials and imports the first key', () => {
  const store = join(root, 'first.json');
  const previousStore = process.env.FAKE_AUTH_STORE;
  const restore = activateFakeCommand(fake);
  process.env.FAKE_AUTH_STORE = store;
  try {
    const empty = exportCredentials();
    assert.deepEqual(empty, { ok: true, value: [] });
    const saved = storeKey('nvidia', 'NVIDIA NIM', 'nvapi-test-key');
    assert.deepEqual(saved, { ok: true, value: true });
    const entries = JSON.parse(readFileSync(store, 'utf8')) as {
      integrationID: string;
      active: boolean;
      value: { key: string };
    }[];
    assert.equal(entries.length, 1);
    assert.equal(entries[0]?.integrationID, 'nvidia');
    assert.equal(entries[0]?.active, true);
    assert.equal(entries[0]?.value.key, 'nvapi-test-key');
  } finally {
    if (previousStore === undefined) delete process.env.FAKE_AUTH_STORE;
    else process.env.FAKE_AUTH_STORE = previousStore;
    restore();
  }
});

test('storeKey replaces the active key for the same integration and keeps the others', () => {
  const store = join(root, 'second.json');
  writeFileSync(
    store,
    JSON.stringify([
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
    ]),
  );
  const previousStore = process.env.FAKE_AUTH_STORE;
  const restore = activateFakeCommand(fake);
  process.env.FAKE_AUTH_STORE = store;
  try {
    const saved = storeKey('nvidia', 'NVIDIA NIM', 'new-key');
    assert.deepEqual(saved, { ok: true, value: true });
    const entries = JSON.parse(readFileSync(store, 'utf8')) as {
      id: string;
      integrationID: string;
      active: boolean;
      value: { key: string };
    }[];
    assert.equal(
      entries.filter((entry) => entry.integrationID === 'nvidia' && entry.active).length,
      1,
    );
    assert.equal(entries.filter((entry) => entry.integrationID === 'nvidia').length, 2);
    assert.equal(entries.find((entry) => entry.integrationID === 'openrouter')?.active, true);
    assert.equal(entries.find((entry) => entry.id === 'cred_a')?.active, false);
  } finally {
    if (previousStore === undefined) delete process.env.FAKE_AUTH_STORE;
    else process.env.FAKE_AUTH_STORE = previousStore;
    restore();
  }
});
