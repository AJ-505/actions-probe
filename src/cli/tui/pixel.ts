import { seg, type Line, type Seg } from './line.ts';
import type { Tone } from './theme.ts';

export const ROBOT: readonly string[] = [
  '.........###.....#.',
  '..........#.....###',
  '..........#......#.',
  '......#########....',
  '.....##.......##...',
  '...#.##.oo.oo.##.#.',
  '...#.##.oo.oo.##.#.',
  '.#...##.......##...',
  '###...#########....',
  '.#.....##...##.....',
];

const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  f: ['...###', '..##..', '######', '..##..', '..##..', '..##..', '..##..'],
  r: ['......', '......', '##.###', '####..', '##....', '##....', '##....'],
  e: ['......', '......', '.####.', '##..##', '######', '##....', '.#####'],
  c: ['......', '......', '.####.', '##..##', '##....', '##..##', '.####.'],
  o: ['......', '......', '.####.', '##..##', '##..##', '##..##', '.####.'],
  d: ['....##', '....##', '.#####', '##..##', '##..##', '##..##', '.#####'],
};

const GLYPH_WIDTH = 6;
const GLYPH_HEIGHT = 7;

export const wordmark = (word: string): string[] => {
  const letters = Array.from(word).map(
    (letter) =>
      GLYPHS[letter] ?? Array.from({ length: GLYPH_HEIGHT }, () => '.'.repeat(GLYPH_WIDTH)),
  );
  return Array.from({ length: GLYPH_HEIGHT }, (_, row) =>
    letters.map((glyph) => glyph[row] ?? '').join('.'),
  );
};

export const stamp = (
  canvas: readonly string[],
  art: readonly string[],
  top: number,
  left: number,
): string[] =>
  canvas.map((row, index) => {
    const source = art[index - top];
    if (source === undefined) return row;
    const cells = Array.from(row);
    Array.from(source).forEach((cell, offset) => {
      if (cell !== '.') cells[left + offset] = cell;
    });
    return cells.join('');
  });

export const blankCanvas = (width: number, height: number): string[] =>
  Array.from({ length: height }, () => '.'.repeat(width));

type Pixel = Tone | null;

const toneOf = (cell: string): Pixel => {
  if (cell === 'o') return 'mintBright';
  if (cell === '.') return null;
  return 'mint';
};

const shaded = (rows: readonly string[]): Pixel[][] =>
  rows.map((row, rowIndex) =>
    Array.from(row).map((cell, column) => {
      const tone = toneOf(cell);
      if (tone !== null || rowIndex === 0) return tone;
      const above = rows[rowIndex - 1]?.[column] ?? '.';
      return above === '#' ? 'mintShade' : null;
    }),
  );

const plain = (rows: readonly string[]): Pixel[][] =>
  rows.map((row) => Array.from(row).map((cell) => (cell === '.' ? null : 'mint')));

const cellOf = (top: Pixel, bottom: Pixel, mono: boolean): Seg => {
  if (top === null && bottom === null) return seg(' ');
  if (top === null) return seg('▄', bottom ?? undefined);
  if (bottom === null) return seg('▀', top);
  if (top === bottom || mono) return seg('█', top);
  return seg('▀', top, { bg: bottom });
};

const sameStyle = (left: Seg, right: Seg): boolean => left.fg === right.fg && left.bg === right.bg;

const merge = (cells: readonly Seg[]): Line =>
  cells.reduce<Seg[]>((merged, cell) => {
    const last = merged.at(-1);
    if (last !== undefined && sameStyle(last, cell)) {
      merged[merged.length - 1] = { ...last, text: `${last.text}${cell.text}` };
      return merged;
    }
    merged.push(cell);
    return merged;
  }, []);

export const pixelLines = (rows: readonly string[], mono: boolean): Line[] => {
  const grid = mono ? plain(rows) : shaded(rows);
  const lines: Line[] = [];
  for (let row = 0; row < grid.length; row += 2) {
    const top = grid[row] ?? [];
    const bottom = grid[row + 1] ?? [];
    lines.push(merge(top.map((pixel, column) => cellOf(pixel, bottom[column] ?? null, mono))));
  }
  return lines;
};

const HERO_GAP = 3;
const WORD_TOP = 2;

export const heroArt = (): string[] => {
  const word = wordmark('freecode');
  const robotWidth = ROBOT[0]?.length ?? 0;
  const width = robotWidth + HERO_GAP + (word[0]?.length ?? 0);
  const canvas = blankCanvas(width, ROBOT.length);
  return stamp(stamp(canvas, ROBOT, 0, 0), word, WORD_TOP, robotWidth + HERO_GAP);
};

export const robotIcon = (): Line => [
  seg('▐', 'mint'),
  seg('▪▪', 'ink', { bg: 'mint' }),
  seg('▌', 'mint'),
];

export const ICON_WIDTH = 4;
