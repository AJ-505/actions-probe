export type Edit = {
  readonly buffer: string;
  readonly cursor: number;
};

const MAX_BUFFER = 20_000;
const SEPARATOR = /\r\n?/gu;

export const emptyEdit: Edit = { buffer: '', cursor: 0 };

const sanitize = (text: string): string => {
  const normalized = text.replace(SEPARATOR, '\n').replace(/\t/gu, '  ');
  let clean = '';
  for (const character of normalized) {
    const code = character.codePointAt(0) ?? 0;
    if (code === 10 || (code >= 32 && code !== 127)) clean += character;
  }
  return clean;
};

const prevIndex = (buffer: string, index: number): number => {
  if (index <= 0) return 0;
  const low = buffer.charCodeAt(index - 1);
  if (index >= 2 && low >= 0xdc00 && low <= 0xdfff) {
    const high = buffer.charCodeAt(index - 2);
    if (high >= 0xd800 && high <= 0xdbff) return index - 2;
  }
  return index - 1;
};

const nextIndex = (buffer: string, index: number): number => {
  if (index >= buffer.length) return buffer.length;
  const high = buffer.charCodeAt(index);
  if (high >= 0xd800 && high <= 0xdbff && index + 1 < buffer.length) {
    const low = buffer.charCodeAt(index + 1);
    if (low >= 0xdc00 && low <= 0xdfff) return index + 2;
  }
  return index + 1;
};

export const insertText = (edit: Edit, raw: string): Edit => {
  const clean = sanitize(raw);
  if (clean === '') return edit;
  const before = edit.buffer.slice(0, edit.cursor);
  const after = edit.buffer.slice(edit.cursor);
  const room = Math.max(0, MAX_BUFFER - before.length - after.length);
  const added = clean.slice(0, room);
  return {
    buffer: `${before}${added}${after}`,
    cursor: edit.cursor + added.length,
  };
};

export const backspace = (edit: Edit): Edit => {
  if (edit.cursor === 0) return edit;
  const previous = prevIndex(edit.buffer, edit.cursor);
  return {
    buffer: `${edit.buffer.slice(0, previous)}${edit.buffer.slice(edit.cursor)}`,
    cursor: previous,
  };
};

export const deleteForward = (edit: Edit): Edit => {
  if (edit.cursor >= edit.buffer.length) return edit;
  const next = nextIndex(edit.buffer, edit.cursor);
  return {
    buffer: `${edit.buffer.slice(0, edit.cursor)}${edit.buffer.slice(next)}`,
    cursor: edit.cursor,
  };
};

export const moveLeft = (edit: Edit): Edit => ({
  ...edit,
  cursor: prevIndex(edit.buffer, edit.cursor),
});

export const moveRight = (edit: Edit): Edit => ({
  ...edit,
  cursor: nextIndex(edit.buffer, edit.cursor),
});

export const lineStart = (buffer: string, cursor: number): number => {
  const found = buffer.lastIndexOf('\n', cursor - 1);
  return found < 0 ? 0 : found + 1;
};

export const lineEnd = (buffer: string, cursor: number): number => {
  const found = buffer.indexOf('\n', cursor);
  return found < 0 ? buffer.length : found;
};

export const moveHome = (edit: Edit): Edit => ({
  ...edit,
  cursor: lineStart(edit.buffer, edit.cursor),
});

export const moveEnd = (edit: Edit): Edit => ({
  ...edit,
  cursor: lineEnd(edit.buffer, edit.cursor),
});

export const moveCursorLine = (edit: Edit, direction: -1 | 1): Edit | null => {
  const { buffer, cursor } = edit;
  const start = lineStart(buffer, cursor);
  const column = Array.from(buffer.slice(start, cursor)).length;
  if (direction < 0) {
    if (start === 0) return null;
    const previousEnd = start - 1;
    const previousStart = lineStart(buffer, previousEnd);
    const previous = Array.from(buffer.slice(previousStart, previousEnd));
    return { buffer, cursor: previousStart + previous.slice(0, column).join('').length };
  }
  const end = lineEnd(buffer, cursor);
  if (end >= buffer.length) return null;
  const nextStart = end + 1;
  const nextEnd = lineEnd(buffer, nextStart);
  const next = Array.from(buffer.slice(nextStart, nextEnd));
  return { buffer, cursor: nextStart + next.slice(0, column).join('').length };
};

export const atPathTokenStart = (edit: Edit): boolean => {
  const before = edit.buffer.slice(0, edit.cursor);
  return before === '' || /\s$/u.test(before);
};

export const killToLineStart = (edit: Edit): Edit => {
  const start = lineStart(edit.buffer, edit.cursor);
  return {
    buffer: `${edit.buffer.slice(0, start)}${edit.buffer.slice(edit.cursor)}`,
    cursor: start,
  };
};

export const killToLineEnd = (edit: Edit): Edit => {
  const end = lineEnd(edit.buffer, edit.cursor);
  return {
    buffer: `${edit.buffer.slice(0, edit.cursor)}${edit.buffer.slice(end)}`,
    cursor: edit.cursor,
  };
};

const isSpace = (character: string | undefined): boolean => character === ' ' || character === '\n';

export const killWordBackward = (edit: Edit): Edit => {
  let index = edit.cursor;
  while (index > 0 && isSpace(edit.buffer[index - 1])) index -= 1;
  while (index > 0 && !isSpace(edit.buffer[index - 1])) index -= 1;
  return {
    buffer: `${edit.buffer.slice(0, index)}${edit.buffer.slice(edit.cursor)}`,
    cursor: index,
  };
};

export const clearLine = (edit: Edit): Edit => killToLineStart(edit);

export const setBuffer = (buffer: string): Edit => {
  const clean = sanitize(buffer);
  return { buffer: clean, cursor: clean.length };
};
