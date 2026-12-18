import type { Entry } from './transcript.ts';

type ActivityKind = 'command' | 'edit' | 'thought' | 'read' | 'tool';

const ORDER: readonly ActivityKind[] = ['command', 'edit', 'thought', 'read', 'tool'];

const LABELS: Readonly<Record<ActivityKind, string>> = {
  command: 'command',
  edit: 'edit',
  thought: 'thought',
  read: 'read',
  tool: 'tool',
};

const ALIASES: Readonly<Record<string, ActivityKind>> = {
  bash: 'command',
  shell: 'command',
  command: 'command',
  terminal: 'command',
  exec: 'command',
  run: 'command',
  edit: 'edit',
  write: 'edit',
  patch: 'edit',
  apply_patch: 'edit',
  multiedit: 'edit',
  edit_file: 'edit',
  write_file: 'edit',
  read: 'read',
  read_file: 'read',
  view: 'read',
  cat: 'read',
};

const toolName = (text: string): string => {
  const trimmed = text.trim();
  if (trimmed === '') return '';
  const split = trimmed.search(/\s/u);
  return (split < 0 ? trimmed : trimmed.slice(0, split)).toLowerCase();
};

const toolKind = (name: string): ActivityKind => ALIASES[name] ?? 'tool';

export const isActivityEntry = (entry: Entry): boolean =>
  entry.kind === 'thought' || entry.kind === 'tool';

export const activitySummary = (entries: readonly Entry[]): string => {
  const counts: Record<ActivityKind, number> = {
    command: 0,
    edit: 0,
    thought: 0,
    read: 0,
    tool: 0,
  };
  for (const entry of entries) {
    if (entry.kind === 'thought') {
      if (entry.text.trim() !== '') counts.thought += 1;
      continue;
    }
    if (entry.kind !== 'tool') continue;
    const name = toolName(entry.text);
    if (name === '') continue;
    counts[toolKind(name)] += 1;
  }
  return ORDER.filter((kind) => counts[kind] > 0)
    .map((kind) => `${counts[kind]} ${LABELS[kind]}${counts[kind] === 1 ? '' : 's'}`)
    .join(', ');
};
