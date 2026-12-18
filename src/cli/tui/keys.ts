export type KeyName =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'home'
  | 'end'
  | 'delete'
  | 'pageup'
  | 'pagedown'
  | 'scrollup'
  | 'scrolldown'
  | 'escape'
  | 'f1'
  | 'f2';

export type KeyEvent =
  | { readonly kind: 'key'; readonly name: KeyName }
  | { readonly kind: 'char'; readonly char: string }
  | { readonly kind: 'paste'; readonly text: string }
  | { readonly kind: 'wheel'; readonly direction: 'up' | 'down' }
  | { readonly kind: 'click'; readonly col: number; readonly row: number }
  | { readonly kind: 'drag'; readonly col: number; readonly row: number }
  | { readonly kind: 'release'; readonly col: number; readonly row: number };

const SEQUENCES: readonly (readonly [string, KeyName])[] = [
  ['\x1b[A', 'up'],
  ['\x1b[B', 'down'],
  ['\x1b[C', 'right'],
  ['\x1b[D', 'left'],
  ['\x1b[H', 'home'],
  ['\x1b[F', 'end'],
  ['\x1b[1~', 'home'],
  ['\x1b[4~', 'end'],
  ['\x1b[7~', 'home'],
  ['\x1b[8~', 'end'],
  ['\x1b[3~', 'delete'],
  ['\x1b[5~', 'pageup'],
  ['\x1b[6~', 'pagedown'],
  ['\x1b[11~', 'f1'],
  ['\x1b[12~', 'f2'],
  ['\x1b[[A', 'f1'],
  ['\x1b[[B', 'f2'],
  ['\x1b[1;2A', 'scrollup'],
  ['\x1b[1;2B', 'scrolldown'],
  ['\x1b[1;3A', 'scrollup'],
  ['\x1b[1;3B', 'scrolldown'],
  ['\x1b[1;5A', 'scrollup'],
  ['\x1b[1;5B', 'scrolldown'],
  ['\x1bOA', 'up'],
  ['\x1bOB', 'down'],
  ['\x1bOC', 'right'],
  ['\x1bOD', 'left'],
  ['\x1bOH', 'home'],
  ['\x1bOF', 'end'],
  ['\x1bOP', 'f1'],
  ['\x1bOQ', 'f2'],
];

const PASTE_START = '\x1b[200~';
const PASTE_END = '\x1b[201~';
const MOUSE = /^\[<(\d+);(\d+);(\d+)([Mm])/u;
const UNKNOWN = /^(?:\[[0-9;?<]*[A-Za-z~]|O[A-Za-z])/u;
const WHEEL = 64;
const MOTION = 32;

type Step = { readonly event: KeyEvent | null; readonly rest: string };

const mouseStep = (data: string): Step | null => {
  const match = MOUSE.exec(data.slice(1));
  if (match === null) return null;
  const code = Number(match[1]);
  const col = Number(match[2]) - 1;
  const row = Number(match[3]) - 1;
  const final = match[4];
  const rest = data.slice(1 + match[0].length);
  if ((code & WHEEL) !== 0) {
    if ((code & MOTION) !== 0) return { event: null, rest };
    return { event: { kind: 'wheel', direction: code % 2 === 0 ? 'up' : 'down' }, rest };
  }
  if ((code & 3) === 0) {
    if ((code & MOTION) !== 0) return { event: { kind: 'drag', col, row }, rest };
    if (final === 'M') return { event: { kind: 'click', col, row }, rest };
  }
  if (final === 'm') return { event: { kind: 'release', col, row }, rest };
  return { event: null, rest };
};

const escapeStep = (data: string): Step => {
  const mouse = mouseStep(data);
  if (mouse !== null) return mouse;
  const known = SEQUENCES.find(([code]) => data.startsWith(code));
  if (known !== undefined) {
    return { event: { kind: 'key', name: known[1] }, rest: data.slice(known[0].length) };
  }
  const unknown = UNKNOWN.exec(data.slice(1));
  if (unknown !== null) return { event: null, rest: data.slice(1 + unknown[0].length) };
  if (data.length > 1 && data[1] !== '\x1b') {
    const next = data.slice(1);
    const char = String.fromCodePoint(next.codePointAt(0) ?? 0);
    return { event: null, rest: next.slice(char.length) };
  }
  return { event: { kind: 'key', name: 'escape' }, rest: data.slice(1) };
};

const charStep = (data: string): Step => {
  const char = String.fromCodePoint(data.codePointAt(0) ?? 0);
  return { event: { kind: 'char', char }, rest: data.slice(char.length) };
};

export type KeyParser = { readonly feed: (chunk: string) => KeyEvent[] };

export const createKeyParser = (): KeyParser => {
  let paste: string | null = null;
  const feed = (chunk: string): KeyEvent[] => {
    const events: KeyEvent[] = [];
    let data = chunk;
    while (data.length > 0) {
      if (paste !== null) {
        const end = data.indexOf(PASTE_END);
        if (end < 0) {
          paste += data;
          return events;
        }
        events.push({ kind: 'paste', text: `${paste}${data.slice(0, end)}` });
        paste = null;
        data = data.slice(end + PASTE_END.length);
        continue;
      }
      if (data.startsWith(PASTE_START)) {
        paste = '';
        data = data.slice(PASTE_START.length);
        continue;
      }
      const step = data.startsWith('\x1b') ? escapeStep(data) : charStep(data);
      if (step.event !== null) events.push(step.event);
      data = step.rest;
    }
    return events;
  };
  return { feed };
};
