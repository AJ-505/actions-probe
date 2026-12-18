import { stripVTControlCharacters } from 'node:util';

const MARK = /^\p{Mark}$/u;
const EMOJI = /^\p{Emoji}$/u;
const EMOJI_PRESENTATION = /^\p{Emoji_Presentation}$/u;
const EXTENDED_PICTOGRAPHIC = /^\p{Extended_Pictographic}$/u;

const WIDE: readonly (readonly [number, number])[] = [
  [0x1100, 0x115f],
  [0x2329, 0x232a],
  [0x2e80, 0x303e],
  [0x3041, 0x33ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xa000, 0xa4cf],
  [0xa960, 0xa97f],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xfe10, 0xfe19],
  [0xfe30, 0xfe4f],
  [0xff00, 0xff60],
  [0xffe0, 0xffe6],
  [0x16fe0, 0x16fe4],
  [0x17000, 0x18d08],
  [0x1b000, 0x1b2fb],
  [0x20000, 0x3fffd],
];

const within = (ranges: readonly (readonly [number, number])[], code: number): boolean =>
  ranges.some(([low, high]) => code >= low && code <= high);

const isCjkWide = (code: number): boolean => within(WIDE, code);

const isRegionalIndicator = (code: number): boolean => code >= 0x1f1e6 && code <= 0x1f1ff;

const isVariationSelector = (code: number): boolean =>
  (code >= 0xfe00 && code <= 0xfe0f) || (code >= 0xe0100 && code <= 0xe01ef);

const isSkinTone = (code: number): boolean => code >= 0x1f3fb && code <= 0x1f3ff;

const isTag = (code: number): boolean => code >= 0xe0020 && code <= 0xe007f;

const isFormat = (code: number): boolean =>
  (code >= 0x200b && code <= 0x200f && code !== 0x200d) || code === 0x2060 || code === 0xfeff;

const isZeroWidth = (code: number, character: string): boolean =>
  isVariationSelector(code) ||
  isSkinTone(code) ||
  isTag(code) ||
  code === 0x20e3 ||
  isFormat(code) ||
  MARK.test(character);

const isExtend = (code: number, character: string): boolean => isZeroWidth(code, character);

const charLength = (code: number): number => (code > 0xffff ? 2 : 1);

const codePointAt = (text: string, index: number): number => text.codePointAt(index) ?? 0;

type ClusterInfo = { readonly end: number; readonly width: number };

const clusterAt = (text: string, start: number): ClusterInfo => {
  const first = codePointAt(text, start);
  const firstChar = String.fromCodePoint(first);
  let index = start + charLength(first);
  let hasRegionalPair = false;
  if (isRegionalIndicator(first)) {
    const next = text.codePointAt(index);
    if (next !== undefined && isRegionalIndicator(next)) {
      hasRegionalPair = true;
      index += charLength(next);
    }
  }
  let hasZwj = false;
  let hasVs15 = false;
  let hasVs16 = false;
  let hasModifier = false;
  let hasKeycap = false;
  let hasPictographic = EXTENDED_PICTOGRAPHIC.test(firstChar);
  while (index < text.length) {
    const code = codePointAt(text, index);
    const character = String.fromCodePoint(code);
    if (code === 0x200d) {
      const nextIndex = index + 1;
      const nextCode = text.codePointAt(nextIndex);
      if (nextCode === undefined) {
        index = nextIndex;
        break;
      }
      const nextChar = String.fromCodePoint(nextCode);
      hasZwj = true;
      if (EXTENDED_PICTOGRAPHIC.test(nextChar)) hasPictographic = true;
      index = nextIndex + charLength(nextCode);
      continue;
    }
    if (!isExtend(code, character)) break;
    if (code === 0xfe0f) hasVs16 = true;
    if (code === 0xfe0e) hasVs15 = true;
    if (isSkinTone(code)) hasModifier = true;
    if (code === 0x20e3) hasKeycap = true;
    index += charLength(code);
  }
  let width = 1;
  if (first < 0x20 || (first >= 0x7f && first <= 0x9f) || isZeroWidth(first, firstChar)) {
    width = 0;
  } else if (hasKeycap) {
    width = 2;
  } else if (hasModifier) {
    width = 2;
  } else if (hasZwj) {
    width = hasPictographic || EMOJI_PRESENTATION.test(firstChar) ? 2 : isCjkWide(first) ? 2 : 1;
  } else if (hasVs15) {
    width = isCjkWide(first) && !EXTENDED_PICTOGRAPHIC.test(firstChar) ? 2 : 1;
  } else if (hasVs16) {
    width =
      EXTENDED_PICTOGRAPHIC.test(firstChar) ||
      EMOJI.test(firstChar) ||
      EMOJI_PRESENTATION.test(firstChar)
        ? 2
        : isCjkWide(first)
          ? 2
          : 1;
  } else if (isRegionalIndicator(first)) {
    width = hasRegionalPair ? 2 : 1;
  } else if (EMOJI_PRESENTATION.test(firstChar)) {
    width = 2;
  } else if (isCjkWide(first)) {
    width = 2;
  }
  return { end: index, width };
};

export type Grapheme = {
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly width: number;
};

export const segmentGraphemes = (text: string): Grapheme[] => {
  const segments: Grapheme[] = [];
  let index = 0;
  while (index < text.length) {
    const cluster = clusterAt(text, index);
    segments.push({
      text: text.slice(index, cluster.end),
      start: index,
      end: cluster.end,
      width: cluster.width,
    });
    index = cluster.end;
  }
  return segments;
};

export const charWidth = (character: string): number => plainWidth(character);

const plainWidth = (text: string): number => {
  let ascii = true;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code < 0x20 || code >= 0x7f) {
      ascii = false;
      break;
    }
  }
  if (ascii) return text.length;
  let width = 0;
  let index = 0;
  while (index < text.length) {
    const cluster = clusterAt(text, index);
    width += cluster.width;
    index = cluster.end;
  }
  return width;
};

export const visibleWidth = (text: string): number => plainWidth(stripVTControlCharacters(text));

const hasEmojiModifier = (text: string): boolean => {
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code >= 0x1f3fb && code <= 0x1f3ff) return true;
  }
  return false;
};

export const emojiModifierRuns = (text: string): number => {
  if (!hasEmojiModifier(text)) return 0;
  let runs = 0;
  let inRun = false;
  for (const segment of segmentGraphemes(text)) {
    const modifier = hasEmojiModifier(segment.text);
    if (modifier && !inRun) runs += 1;
    inRun = modifier;
  }
  return runs;
};

export const padTo = (text: string, width: number): string =>
  text + ' '.repeat(Math.max(0, width - visibleWidth(text)));

const printable = (code: number): boolean =>
  code === 10 || (code >= 32 && code !== 127 && (code < 0x80 || code > 0x9f));

export const sanitizeText = (text: string): string => {
  const normalized = stripVTControlCharacters(text).replace(/\r\n?/gu, '\n').replace(/\t/gu, '  ');
  let clean = '';
  for (const character of normalized) {
    if (printable(character.codePointAt(0) ?? 0)) clean += character;
  }
  return clean;
};

const takeWidth = (text: string, width: number): string => {
  let used = 0;
  let end = 0;
  let index = 0;
  while (index < text.length) {
    const cluster = clusterAt(text, index);
    if (used + cluster.width > width) break;
    used += cluster.width;
    end = cluster.end;
    index = cluster.end;
  }
  return text.slice(0, end);
};

export const truncatePlain = (text: string, width: number): string => {
  if (width <= 0) return '';
  const flat = text.replace(/\s*\n\s*/gu, ' ');
  if (plainWidth(flat) <= width) return flat;
  if (width === 1) return '…';
  return `${takeWidth(flat, width - 1)}…`;
};

export const truncateStart = (text: string, width: number): string => {
  if (width <= 0) return '';
  if (plainWidth(text) <= width) return text;
  if (width === 1) return '…';
  const segments = segmentGraphemes(text);
  const kept: Grapheme[] = [];
  let used = 0;
  for (let index = segments.length - 1; index >= 0; index -= 1) {
    const segment = segments[index];
    if (segment === undefined) continue;
    if (used + segment.width > width - 1) break;
    used += segment.width;
    kept.unshift(segment);
  }
  return `…${kept.map((segment) => segment.text).join('')}`;
};

const breakWord = (word: string, width: number): string[] => {
  const safeWidth = Math.max(1, width);
  const chunks: string[] = [];
  let current = '';
  let used = 0;
  for (const segment of segmentGraphemes(word)) {
    if (segment.width > safeWidth) {
      if (current !== '') {
        chunks.push(current);
        current = '';
        used = 0;
      }
      chunks.push('?'.repeat(safeWidth));
      continue;
    }
    if (used + segment.width > safeWidth && current !== '') {
      chunks.push(current);
      current = '';
      used = 0;
    }
    current += segment.text;
    used += segment.width;
  }
  if (current !== '' || chunks.length === 0) chunks.push(current);
  return chunks;
};

const wrapParagraph = (text: string, width: number): string[] => {
  if (text === '') return [''];
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current === '' ? word : `${current} ${word}`;
    if (plainWidth(candidate) <= width) {
      current = candidate;
      continue;
    }
    if (current !== '') {
      lines.push(current);
      current = '';
    }
    if (plainWidth(word) <= width) {
      current = word;
    } else {
      const chunks = breakWord(word, width);
      const last = chunks.pop() ?? '';
      lines.push(...chunks);
      current = last;
    }
  }
  if (current !== '' || lines.length === 0) lines.push(current);
  return lines;
};

export const wrapPlain = (text: string, width: number): string[] => {
  const safeWidth = Math.max(1, width);
  const paragraphs = text.replace(/\r\n?/gu, '\n').split('\n');
  return paragraphs.flatMap((paragraph) => wrapParagraph(paragraph, safeWidth));
};
