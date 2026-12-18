import { stripVTControlCharacters } from 'node:util';
import type { Row, Seg } from './line.ts';
import { segmentGraphemes, visibleWidth } from './text.ts';

export type Point = { readonly row: number; readonly col: number };

export type Selection = { readonly anchor: Point; readonly focus: Point };

export type SelectionSpan = { readonly start: Point; readonly end: Point };

export const selectionSpan = (selection: Selection): SelectionSpan => {
  const { anchor, focus } = selection;
  const forward = anchor.row < focus.row || (anchor.row === focus.row && anchor.col <= focus.col);
  return forward ? { start: anchor, end: focus } : { start: focus, end: anchor };
};

export const selectionEmpty = (selection: Selection): boolean => {
  const { start, end } = selectionSpan(selection);
  return start.row === end.row && start.col === end.col;
};

const takeColumns = (text: string, from: number, to: number): string => {
  let column = 0;
  let kept = '';
  for (const grapheme of segmentGraphemes(text)) {
    if (column >= from && column < to) kept += grapheme.text;
    column += grapheme.width;
    if (column >= to) break;
  }
  return kept;
};

export const selectionText = (rows: readonly string[], selection: Selection | null): string => {
  if (selection === null || selectionEmpty(selection)) return '';
  const { start, end } = selectionSpan(selection);
  const lines: string[] = [];
  for (let index = start.row; index <= end.row && index < rows.length; index += 1) {
    const text = stripVTControlCharacters(rows[index] ?? '');
    const from = index === start.row ? start.col : 0;
    const to = index === end.row ? end.col + 1 : Number.MAX_SAFE_INTEGER;
    lines.push(takeColumns(text, from, to).trimEnd());
  }
  return lines.join('\n');
};

const markSegment = (part: Seg, from: number, to: number, offset: number): Seg[] => {
  const pieces: Seg[] = [];
  let column = offset;
  let text = '';
  let marked: boolean | null = null;
  const flush = (): void => {
    if (text === '') return;
    pieces.push(marked === true ? { ...part, text, inverse: true } : { ...part, text });
    text = '';
  };
  for (const grapheme of segmentGraphemes(part.text)) {
    const next = column + grapheme.width;
    const selected =
      grapheme.width === 0 ? column >= from && column < to : column < to && next > from;
    if (marked !== null && marked !== selected) flush();
    marked = selected;
    text += grapheme.text;
    column = next;
  }
  flush();
  return pieces;
};

const markRow = (row: Row, index: number, span: SelectionSpan): Row => {
  if (index < span.start.row || index > span.end.row) return row;
  const from = index === span.start.row ? span.start.col : 0;
  const to = index === span.end.row ? span.end.col + 1 : Number.MAX_SAFE_INTEGER;
  const line: Seg[] = [];
  let column = 0;
  for (const part of row.line) {
    line.push(...markSegment(part, from, to, column));
    column += visibleWidth(part.text);
  }
  return { ...row, line };
};

export const selectedRows = (rows: readonly Row[], selection: Selection | null): readonly Row[] => {
  if (selection === null || selectionEmpty(selection)) return rows;
  const span = selectionSpan(selection);
  return rows.map((row, index) => markRow(row, index, span));
};
