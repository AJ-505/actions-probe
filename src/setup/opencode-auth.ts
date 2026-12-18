import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { err, ok, type Result } from '../core/result.ts';
import { array, boolean, object, parseJsonAs, string, unknown } from '../core/schema.ts';
import { resolveCommand } from './readiness.ts';

const credentialSchema = object({
  id: string({ min: 1 }),
  integrationID: string({ min: 1 }),
  label: string(),
  active: boolean(),
  value: unknown(),
});

const exportSchema = array(credentialSchema);

export type Credential = {
  readonly id: string;
  readonly integrationID: string;
  readonly label: string;
  readonly active: boolean;
  readonly value: unknown;
};

const runOpenCode = (args: readonly string[], input?: string) => {
  const command = resolveCommand('opencode', process.env) ?? 'opencode';
  const standalone = spawnSync(command, [...args, '--standalone'], {
    encoding: 'utf8',
    input,
    timeout: 60_000,
  });
  return standalone.status === 0
    ? standalone
    : spawnSync(command, [...args], { encoding: 'utf8', input, timeout: 60_000 });
};

export const exportCredentials = (): Result<readonly Credential[], string> => {
  const exported = runOpenCode(['auth', 'export']);
  if (exported.status !== 0) return err('opencode auth export failed');
  if (exported.stdout.trim() === '') return ok([]);
  const parsed = parseJsonAs(exportSchema, exported.stdout);
  return parsed.ok
    ? parsed
    : err(
        `opencode auth export printed an unknown shape: ${parsed.error.path} ${parsed.error.message}`,
      );
};

export const withKey = (
  existing: readonly Credential[],
  integration: string,
  label: string,
  key: string,
): Credential[] => [
  ...existing.map((entry) =>
    entry.integrationID === integration ? { ...entry, active: false } : entry,
  ),
  {
    id: `cred_${randomBytes(12).toString('hex')}`,
    integrationID: integration,
    label,
    active: true,
    value: { type: 'key', key },
  },
];

export const storeKey = (integration: string, label: string, key: string): Result<true, string> => {
  const existing = exportCredentials();
  if (!existing.ok) return existing;
  const imported = runOpenCode(
    ['auth', 'import'],
    JSON.stringify(withKey(existing.value, integration, label, key)),
  );
  if (imported.status !== 0)
    return err(`opencode auth import failed (exit ${imported.status ?? 'none'})`);
  const after = exportCredentials();
  if (!after.ok) return after;
  const saved = after.value.some((entry) => entry.integrationID === integration && entry.active);
  return saved ? ok(true) : err(`OpenCode did not keep the ${label} key`);
};
