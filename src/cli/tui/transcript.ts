import { onSurface, padLine, seg, space, type Line } from './line.ts';
import { sanitizeText, truncatePlain, visibleWidth, wrapPlain } from './text.ts';
import type { Tone } from './theme.ts';

export type EntryKind =
  | 'user'
  | 'assistant'
  | 'thought'
  | 'dim'
  | 'notice'
  | 'error'
  | 'success'
  | 'warn'
  | 'tool'
  | 'receipt'
  | 'raw'
  | 'heading';

export type Entry = {
  readonly kind: EntryKind;
  readonly text: string;
  readonly lane?: string | undefined;
};

type Marked = { readonly mark: string; readonly tone: Tone; readonly text: Tone };

const MARKED: Readonly<Partial<Record<EntryKind, Marked>>> = {
  notice: { mark: '', tone: 'lavender', text: 'lavender' },
  error: { mark: '✕ ', tone: 'red', text: 'red' },
  warn: { mark: '! ', tone: 'amber', text: 'amber' },
  success: { mark: '✓ ', tone: 'mint', text: 'mint' },
  receipt: { mark: '◷ ', tone: 'dim', text: 'muted' },
  dim: { mark: '', tone: 'muted', text: 'muted' },
};

const wrapped = (text: string, width: number): string[] =>
  wrapPlain(sanitizeText(text), Math.max(1, width));

const markedLines = (entry: Entry, style: Marked, width: number): Line[] => {
  const markWidth = visibleWidth(style.mark);
  return wrapped(entry.text, width - 2 - markWidth).map((line, index) => [
    space(2),
    index === 0 ? seg(style.mark, style.tone, { bold: true }) : space(markWidth),
    seg(line, style.text),
  ]);
};

const toolLines = (entry: Entry, width: number, last: boolean): Line[] => {
  const clean = sanitizeText(entry.text).replace(/\s+/gu, ' ').trim();
  const split = clean.indexOf(' ');
  const name = split < 0 ? clean : clean.slice(0, split);
  const detail = split < 0 ? '' : clean.slice(split + 1);
  const room = Math.max(1, width - 5 - visibleWidth(name));
  return [
    [
      space(2),
      seg(last ? '└ ' : '├ ', 'dim'),
      seg(name, 'mint'),
      seg(detail === '' ? '' : ` ${truncatePlain(detail, room)}`, 'muted'),
    ],
  ];
};

const userLines = (entry: Entry, width: number, compact: boolean): Line[] => {
  const pad: Line = onSurface(padLine([seg('▎', 'mint')], width), 'card');
  const body = wrapped(entry.text, width - 5).map((line, index) =>
    onSurface(
      padLine(
        [
          seg('▎', 'mint'),
          space(2),
          index === 0 ? seg('❯ ', 'mint', { bold: true }) : space(2),
          seg(line, 'text', { bold: true }),
        ],
        width,
      ),
      'card',
    ),
  );
  return compact ? body : [pad, ...body, pad];
};

export const entryLines = (entry: Entry, width: number, last: boolean, compact = false): Line[] => {
  const marked = MARKED[entry.kind];
  if (marked !== undefined) return markedLines(entry, marked, width);
  switch (entry.kind) {
    case 'user':
      return userLines(entry, width, compact);
    case 'thought':
      return wrapped(entry.text, width - 4).map((line) => [
        space(2),
        seg('┊ ', 'dim'),
        seg(line, 'muted', { italic: true }),
      ]);
    case 'tool':
      return toolLines(entry, width, last);
    case 'heading':
      return wrapped(entry.text, width - 2).map((line) => [
        space(2),
        seg(line, 'mint', { bold: true }),
      ]);
    case 'raw':
      return sanitizeText(entry.text)
        .split('\n')
        .flatMap((line) => wrapPlain(line, Math.max(1, width - 2)))
        .map((line) => [space(2), seg(line, 'muted')]);
    default:
      return wrapped(entry.text.trimEnd(), width).map((line) => [seg(line, 'text')]);
  }
};

type Cached = { readonly width: number; readonly last: boolean; readonly lines: readonly Line[] };

const CACHE = new WeakMap<Entry, Cached>();

const cachedLines = (entry: Entry, width: number, last: boolean): readonly Line[] => {
  const hit = CACHE.get(entry);
  if (hit !== undefined && hit.width === width && hit.last === last) return hit.lines;
  const lines = entryLines(entry, width, last);
  CACHE.set(entry, { width, last, lines });
  return lines;
};

export type LineActivity = { readonly line: number; readonly group: number };

export type TranscriptLayout = {
  readonly lines: Line[];
  readonly origins: number[];
  readonly activities?: readonly LineActivity[];
};

export const transcriptLayout = (entries: readonly Entry[], width: number): TranscriptLayout => {
  const lines: Line[] = [];
  const origins: number[] = [];
  entries.forEach((entry, index) => {
    const rendered = cachedLines(
      entry,
      width,
      entry.kind === 'tool' && entries[index + 1]?.kind !== 'tool',
    );
    for (const line of rendered) {
      lines.push(line);
      origins.push(index);
    }
  });
  return { lines, origins };
};

export const transcriptLines = (entries: readonly Entry[], width: number): Line[] =>
  transcriptLayout(entries, width).lines;
