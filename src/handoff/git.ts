import { spawnSync } from 'node:child_process';

export type GitSnapshot = {
  readonly repo: boolean;
  readonly branch: string;
  readonly head: string;
  readonly status: string;
  readonly diffstat: string;
  readonly diff: string;
  readonly log: string;
};

const git = (cwd: string, args: readonly string[]): string => {
  const result = spawnSync('git', [...args], { cwd, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  return result.status === 0 ? result.stdout.trimEnd() : '';
};

export const gitSnapshot = (cwd: string): GitSnapshot => {
  const repo = git(cwd, ['rev-parse', '--is-inside-work-tree']) === 'true';
  if (!repo) return { repo, branch: '', head: '', status: '', diffstat: '', diff: '', log: '' };
  return {
    repo,
    branch: git(cwd, ['branch', '--show-current']),
    head: git(cwd, ['rev-parse', '--short', 'HEAD']),
    status: git(cwd, ['status', '--porcelain=v1']),
    diffstat: git(cwd, ['diff', 'HEAD', '--stat']),
    diff: git(cwd, ['diff', 'HEAD', '--unified=3']),
    log: git(cwd, ['log', '--oneline', '-3']),
  };
};
