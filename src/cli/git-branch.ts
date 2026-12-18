import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const gitDir = (start: string): string | null => {
  let directory = resolve(start);
  for (;;) {
    const candidate = join(directory, '.git');
    if (existsSync(candidate)) {
      if (statSync(candidate).isDirectory()) return candidate;
      const pointer = /^gitdir:\s*(.+)$/mu.exec(readFileSync(candidate, 'utf8'))?.[1]?.trim();
      return pointer === undefined ? null : resolve(directory, pointer);
    }
    const parent = dirname(directory);
    if (parent === directory) return null;
    directory = parent;
  }
};

export const gitBranch = (cwd: string): string | null => {
  const directory = gitDir(cwd);
  if (directory === null) return null;
  const head = join(directory, 'HEAD');
  if (!existsSync(head)) return null;
  const text = readFileSync(head, 'utf8').trim();
  const ref = /^ref:\s*refs\/heads\/(.+)$/u.exec(text)?.[1];
  if (ref !== undefined) return ref;
  return /^[0-9a-f]{7,}$/u.test(text) ? text.slice(0, 7) : null;
};
