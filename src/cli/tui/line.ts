import { emojiModifierRuns, truncatePlain, visibleWidth } from './text.ts';
import type { Theme, Tone } from './theme.ts';

export type Seg = {
  readonly text: string;
  readonly fg?: Tone | undefined;
  readonly bg?: Tone | undefined;
  readonly bold?: boolean | undefined;
  readonly italic?: boolean | undefined;
  readonly inverse?: boolean | undefined;
};

export type Line = readonly Seg[];

export type Row = { readonly line: Line; readonly base: Tone };

const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const ITALIC = '\x1b[3m';
const INVERSE = '\x1b[7m';

export const seg = (
  text: string,
  fg?: Tone,
  style: { readonly bold?: boolean; readonly italic?: boolean; readonly bg?: Tone } = {},
): Seg => ({ text, fg, ...style });

export const space = (count: number): Seg => ({ text: ' '.repeat(Math.max(0, count)) });

export const lineWidth = (line: Line): number =>
  line.reduce((sum, part) => sum + visibleWidth(part.text), 0);

export const fitLine = (line: Line, width: number): Line => {
  if (lineWidth(line) <= width) return line;
  const fitted: Seg[] = [];
  let room = Math.max(0, width);
  for (const part of line) {
    const size = visibleWidth(part.text);
    if (size <= room) {
      fitted.push(part);
      room -= size;
      continue;
    }
    if (room > 0) fitted.push({ ...part, text: truncatePlain(part.text, room) });
    break;
  }
  return fitted;
};

export const padLine = (line: Line, width: number, bg?: Tone): Line => {
  const fitted = fitLine(line, width);
  const room = width - lineWidth(fitted);
  return room > 0 ? [...fitted, { text: ' '.repeat(room), bg }] : fitted;
};

export const spread = (left: Line, right: Line, width: number): Line => {
  const rightWidth = lineWidth(right);
  const leftWidth = lineWidth(left);
  if (leftWidth + rightWidth + 1 > width) return fitLine(left, width);
  return [...left, space(width - leftWidth - rightWidth), ...right];
};

export const firstFit = (variants: readonly Line[], width: number): Line => {
  const found = variants.find((variant) => lineWidth(variant) <= width);
  return found ?? fitLine(variants.at(-1) ?? [], width);
};

export const centerLine = (line: Line, width: number): Line => {
  const fitted = fitLine(line, width);
  return [space(Math.floor((width - lineWidth(fitted)) / 2)), ...fitted];
};

export const indent = (line: Line, count: number): Line => [space(count), ...line];

export const onSurface = (line: Line, bg: Tone): Line =>
  line.map((part) => (part.bg === undefined ? { ...part, bg } : part));

export const joinLines = (parts: readonly Line[], separator: Line): Line =>
  parts.flatMap((part, index) => (index === 0 ? part : [...separator, ...part]));

const styleOf = (theme: Theme, part: Seg): string =>
  `${part.fg === undefined ? '' : theme.fg[part.fg]}${part.bg === undefined ? '' : theme.bg[part.bg]}${part.bold === true ? BOLD : ''}${part.italic === true ? ITALIC : ''}${part.inverse === true ? INVERSE : ''}`;

export const emitRow = (theme: Theme, row: Row, width: number): string => {
  const base = `${RESET}${theme.bg[row.base]}`;
  const fitted = fitLine(row.line, width);
  let out = base;
  for (const part of fitted) {
    const style = styleOf(theme, part);
    out += style === '' ? part.text : `${style}${part.text}${base}`;
  }
  const runs = emojiModifierRuns(row.line.map((part) => part.text).join(''));
  if (runs > 0) {
    if (theme.depth === 'none') {
      const room = Math.max(0, width - lineWidth(fitted) - runs * 2);
      return `${out}${' '.repeat(room)}${RESET}`;
    }
    return `${out}\x1b[K${RESET}`;
  }
  const room = width - lineWidth(fitted);
  return `${out}${' '.repeat(Math.max(0, room))}${RESET}`;
};

export const plainRow = (row: Row): string => row.line.map((part) => part.text).join('');
