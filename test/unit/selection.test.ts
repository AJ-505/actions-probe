import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Row } from '../../src/cli/tui/line.ts';
import {
  selectedRows,
  selectionEmpty,
  selectionSpan,
  selectionText,
  type Selection,
} from '../../src/cli/tui/selection.ts';

const selection = (
  anchorRow: number,
  anchorCol: number,
  focusRow: number,
  focusCol: number,
): Selection => ({
  anchor: { row: anchorRow, col: anchorCol },
  focus: { row: focusRow, col: focusCol },
});

test('a selection normalizes no matter which corner the drag started from', () => {
  const forward = selectionSpan(selection(1, 4, 3, 2));
  assert.deepEqual(forward, { start: { row: 1, col: 4 }, end: { row: 3, col: 2 } });
  const backward = selectionSpan(selection(3, 2, 1, 4));
  assert.deepEqual(backward, forward);
  assert.equal(selectionEmpty(selection(2, 2, 2, 2)), true);
  assert.equal(selectionEmpty(selection(2, 2, 2, 3)), false);
});

test('selection text keeps every covered row and trims only the tail', () => {
  const rows = ['abcdef', 'ghijkl', 'mnopqr'];
  assert.equal(selectionText(rows, selection(0, 3, 2, 1)), 'def\nghijkl\nmn');
  assert.equal(selectionText(rows, selection(2, 1, 0, 3)), 'def\nghijkl\nmn');
  assert.equal(selectionText(rows, selection(1, 0, 1, 2)), 'ghi');
  assert.equal(selectionText(rows, null), '');
  assert.equal(selectionText(rows, selection(1, 2, 1, 2)), '');
  assert.equal(selectionText(['row   ', 'next'], selection(0, 0, 1, 2)), 'row\nnex');
});

test('selection text strips terminal codes and respects wide graphemes', () => {
  const rows = [`\x1b[32mab\x1b[0m`, 'a世界b'];
  assert.equal(selectionText(rows, selection(0, 1, 0, 2)), 'b');
  assert.equal(selectionText(rows, selection(1, 1, 1, 3)), '世界');
  assert.equal(selectionText(rows, selection(1, 0, 1, 2)), 'a世');
});

const BASIC: readonly Row[] = [
  { line: [{ text: 'abc' }, { text: 'def', fg: 'mint', bold: true }], base: 'ink' },
  { line: [{ text: 'ghi' }], base: 'panel' },
];

test('selected rows are inverse only inside the selection and keep the text', () => {
  const marked = selectedRows(BASIC, selection(0, 2, 0, 4));
  assert.equal(marked[0]?.line.map((part) => part.text).join(''), 'abcdef');
  assert.deepEqual(
    marked[0]?.line.map((part) => [part.text, part.inverse ?? false]),
    [
      ['ab', false],
      ['c', true],
      ['de', true],
      ['f', false],
    ],
  );
  assert.equal(marked[0]?.line[2]?.fg, 'mint');
  assert.equal(marked[0]?.line[2]?.bold, true);
  assert.equal(marked[1], BASIC[1]);
});

const inverseText = (row: Row | undefined): string =>
  (row?.line ?? [])
    .filter((part) => part.inverse === true)
    .map((part) => part.text)
    .join('');

test('a multi-row selection marks the tail of the first row, all of the middle, and the head of the last', () => {
  const rows: readonly Row[] = [
    { line: [{ text: 'first' }], base: 'ink' },
    { line: [{ text: 'middle' }], base: 'ink' },
    { line: [{ text: 'last' }], base: 'ink' },
  ];
  const marked = selectedRows(rows, selection(0, 3, 2, 1));
  assert.equal(inverseText(marked[0]), 'st');
  assert.equal(inverseText(marked[1]), 'middle');
  assert.equal(inverseText(marked[2]), 'la');
});

test('an empty selection leaves the rows untouched', () => {
  assert.equal(selectedRows(BASIC, null), BASIC);
  assert.equal(selectedRows(BASIC, selection(1, 1, 1, 1)), BASIC);
});
