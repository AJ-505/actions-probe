import type { PickerItem, PickerView } from './render.ts';

export type PickerKind = 'sessions' | 'commands' | 'files';

export type PickerOption = {
  readonly item: PickerItem;
  readonly value: string;
};

export type Picker = {
  readonly kind: PickerKind;
  readonly title: string;
  readonly placeholder: string;
  readonly empty: string;
  readonly options: readonly PickerOption[];
  readonly query: string;
  readonly index: number;
};

const LIMIT = 200;

const haystack = (option: PickerOption): string =>
  `${option.item.label} ${option.item.detail}`.toLowerCase();

export const matches = (picker: Picker): PickerOption[] => {
  const terms = picker.query
    .toLowerCase()
    .split(/\s+/u)
    .filter((term) => term !== '');
  if (terms.length === 0) return picker.options.slice(0, LIMIT);
  const found = picker.options.filter((option) =>
    terms.every((term) => haystack(option).includes(term)),
  );
  const first = terms[0] ?? '';
  const leading = found.filter((option) => option.item.label.toLowerCase().startsWith(first));
  const rest = found.filter((option) => !option.item.label.toLowerCase().startsWith(first));
  return [...leading, ...rest].slice(0, LIMIT);
};

export const openPicker = (
  kind: PickerKind,
  title: string,
  placeholder: string,
  empty: string,
  options: readonly PickerOption[],
): Picker => ({ kind, title, placeholder, empty, options, query: '', index: 0 });

export const movePicker = (picker: Picker, delta: number): Picker => {
  const count = matches(picker).length;
  if (count === 0) return picker;
  return { ...picker, index: (picker.index + delta + count) % count };
};

export const typePicker = (picker: Picker, text: string): Picker => ({
  ...picker,
  query: `${picker.query}${text}`,
  index: 0,
});

export const erasePicker = (picker: Picker): Picker => ({
  ...picker,
  query: Array.from(picker.query).slice(0, -1).join(''),
  index: 0,
});

export const selected = (picker: Picker): PickerOption | null =>
  matches(picker)[picker.index] ?? null;

export const pickerView = (picker: Picker): PickerView => ({
  title: picker.title,
  query: picker.query,
  placeholder: picker.placeholder,
  items: matches(picker).map((option) => option.item),
  index: picker.index,
  empty: picker.query === '' ? picker.empty : 'No matches',
});
