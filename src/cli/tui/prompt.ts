import { emptyEdit, insertText, moveCursorLine, moveEnd, setBuffer, type Edit } from './input.ts';

export type HistoryState = {
  readonly items: readonly string[];
  readonly index: number | null;
  readonly draft: Edit;
};

export const emptyHistory: HistoryState = { items: [], index: null, draft: emptyEdit };

const MAX_HISTORY = 100;

export const rememberHistory = (state: HistoryState, text: string): HistoryState => {
  const items = [...state.items, text];
  return {
    items: items.length > MAX_HISTORY ? items.slice(-MAX_HISTORY) : items,
    index: null,
    draft: emptyEdit,
  };
};

export const resetHistory = (state: HistoryState): HistoryState =>
  state.index === null ? state : { items: state.items, index: null, draft: emptyEdit };

export const promptHistory = (
  state: HistoryState,
  edit: Edit,
  direction: 'up' | 'down',
): { readonly state: HistoryState; readonly edit: Edit } => {
  if (state.index === null) {
    const moved = moveCursorLine(edit, direction === 'up' ? -1 : 1);
    if (moved !== null) return { state, edit: moved };
    if (direction === 'down' || state.items.length === 0) return { state, edit };
    const index = state.items.length - 1;
    return {
      state: { items: state.items, index, draft: edit },
      edit: setBuffer(state.items[index] ?? ''),
    };
  }
  if (direction === 'up') {
    const index = Math.max(0, state.index - 1);
    return {
      state: { items: state.items, index, draft: state.draft },
      edit: setBuffer(state.items[index] ?? ''),
    };
  }
  if (state.index >= state.items.length - 1) {
    return {
      state: { items: state.items, index: null, draft: emptyEdit },
      edit: state.draft,
    };
  }
  const index = state.index + 1;
  return {
    state: { items: state.items, index, draft: state.draft },
    edit: setBuffer(state.items[index] ?? ''),
  };
};

export const applyEndKey = (
  edit: Edit,
  scrollOffset: number,
): { readonly edit: Edit; readonly scrollOffset: number } => ({
  edit: moveEnd(edit),
  scrollOffset: scrollOffset > 0 ? 0 : scrollOffset,
});

export const filePickerChoice = (anchor: Edit, path: string): Edit =>
  insertText(anchor, `@${path} `);

export const filePickerCancel = (anchor: Edit, query: string): Edit =>
  query === '' ? anchor : insertText(anchor, `@${query}`);

export const clearTurnHint = (hint: string | null, runningHint: string): string | null =>
  hint === runningHint ? null : hint;
