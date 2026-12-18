import { stripVTControlCharacters, styleText } from 'node:util';

type Style = Parameters<typeof styleText>[0];

export type Ui = {
  readonly color: boolean;
  readonly width: number;
  readonly paint: (style: Style, text: string) => string;
  readonly line: (text?: string) => void;
  readonly write: (text: string) => void;
  readonly error: (text: string) => void;
};

export const createUi = (
  stream: NodeJS.WriteStream,
  errors: NodeJS.WriteStream,
  env: NodeJS.ProcessEnv,
): Ui => {
  const color = stream.isTTY === true && env.NO_COLOR === undefined && env.TERM !== 'dumb';
  return {
    color,
    width: Math.max(60, Math.min(stream.columns ?? 100, 140)),
    paint: (style, text) => (color ? styleText(style, text, { validateStream: false }) : text),
    line: (text = '') => {
      stream.write(`${text}\n`);
    },
    write: (text) => {
      stream.write(text);
    },
    error: (text) => {
      errors.write(`${text}\n`);
    },
  };
};

export const visibleLength = (text: string): number => stripVTControlCharacters(text).length;

export const pad = (text: string, width: number, align: 'left' | 'right' = 'left'): string => {
  const room = Math.max(0, width - visibleLength(text));
  return align === 'left' ? text + ' '.repeat(room) : ' '.repeat(room) + text;
};

export const clip = (text: string, width: number): string =>
  visibleLength(text) <= width
    ? text
    : `${stripVTControlCharacters(text).slice(0, Math.max(0, width - 1))}…`;

export type Column = {
  readonly title: string;
  readonly align?: 'left' | 'right';
  readonly max?: number;
};

export const table = (
  ui: Ui,
  columns: readonly Column[],
  rows: readonly (readonly string[])[],
): void => {
  const widths = columns.map((column, index) =>
    Math.min(
      column.max ?? 60,
      Math.max(visibleLength(column.title), ...rows.map((row) => visibleLength(row[index] ?? ''))),
    ),
  );
  const render = (cells: readonly string[]): string =>
    cells
      .map((cell, index) =>
        pad(clip(cell, widths[index] ?? 10), widths[index] ?? 10, columns[index]?.align),
      )
      .join('  ')
      .trimEnd();
  ui.line(`  ${ui.paint('dim', render(columns.map((column) => column.title)))}`);
  for (const row of rows) ui.line(`  ${render(row)}`);
};

export const bar = (value: number, width: number): string => {
  const filled = Math.round((Math.max(0, Math.min(100, value)) / 100) * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
};

export const fixed = (value: number | null, digits = 1): string =>
  value === null || !Number.isFinite(value) ? '-' : value.toFixed(digits);

export const duration = (ms: number): string => {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

export const until = (from: number, to: number): string => {
  const minutes = Math.max(0, Math.round((to - from) / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
};
