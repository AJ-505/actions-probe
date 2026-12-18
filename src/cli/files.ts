import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const LIMIT = 5000;
const SKIP: ReadonlySet<string> = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.next',
  'target',
]);

const walk = (root: string): string[] => {
  const found: string[] = [];
  const pending = [root];
  while (pending.length > 0 && found.length < LIMIT) {
    const directory = pending.shift() ?? root;
    const listed = readdirSync(directory, { withFileTypes: true, encoding: 'utf8' });
    for (const entry of listed) {
      if (SKIP.has(entry.name)) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) pending.push(path);
      else if (entry.isFile()) found.push(relative(root, path));
    }
  }
  return found.slice(0, LIMIT);
};

export const listFiles = (cwd: string): string[] => {
  const tracked = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    timeout: 3000,
  });
  if (tracked.status === 0) {
    return tracked.stdout
      .split('\n')
      .filter((line) => line !== '')
      .slice(0, LIMIT);
  }
  return walk(cwd);
};
