import {
  centerLine,
  emitRow,
  firstFit,
  fitLine,
  indent,
  joinLines,
  lineWidth,
  onSurface,
  padLine,
  seg,
  space,
  spread,
  type Line,
  type Row,
} from './line.ts';
import { activitySummary, isActivityEntry } from './activity.ts';
import { heroArt, pixelLines, ROBOT, robotIcon } from './pixel.ts';
import { segmentGraphemes, truncatePlain, truncateStart, visibleWidth } from './text.ts';
import { selectedRows, type Selection } from './selection.ts';
import type { Theme, Tone } from './theme.ts';
import { entryLines, type Entry, type TranscriptLayout } from './transcript.ts';

export type { Entry, EntryKind } from './transcript.ts';

export type Mode = 'fullscreen' | 'tty';

export type ThinkingMode = 'summary' | 'expanded' | 'hidden';

export type RecentSession = { readonly title: string; readonly when: string };

export type PickerItem = {
  readonly label: string;
  readonly detail: string;
  readonly aside: string;
};

export type PickerView = {
  readonly title: string;
  readonly query: string;
  readonly placeholder: string;
  readonly items: readonly PickerItem[];
  readonly index: number;
  readonly empty: string;
};

export type Activity = {
  readonly spinner: string;
  readonly label: string;
  readonly seconds: number;
  readonly stopping?: boolean | undefined;
};

export type ScreenInput = { readonly buffer: string; readonly cursor: number };

export type ScreenState = {
  readonly width: number;
  readonly height: number;
  readonly mode: Mode;
  readonly theme: Theme;
  readonly version: string;
  readonly cwd: string;
  readonly branch: string | null;
  readonly providers: readonly string[];
  readonly tokens: number;
  readonly cost: string;
  readonly route: string;
  readonly pick: string | null;
  readonly entries: readonly Entry[];
  readonly recent: readonly RecentSession[] | null;
  readonly input: ScreenInput;
  readonly scrollOffset: number;
  readonly activity: Activity | null;
  readonly hint: string | null;
  readonly picker: PickerView | null;
  readonly thinking?: ThinkingMode | undefined;
  readonly expandedActivities?: readonly number[] | undefined;
  readonly anchorEntry?: number | null | undefined;
  readonly selection?: Selection | null | undefined;
};

export type Cursor = { readonly row: number; readonly col: number };

export type ActivityHit = { readonly row: number; readonly group: number };

export type RenderedScreen = {
  readonly rows: readonly string[];
  readonly cursor: Cursor;
  readonly maxScroll: number;
  readonly viewport: number;
  readonly scrollOffset: number;
  readonly clickTargets: readonly ActivityHit[];
};

type Block = {
  readonly lines: readonly Line[];
  readonly cursor: Cursor | null;
  readonly activities?: readonly ActivityHit[];
};

export const PLACEHOLDER = 'Ask anything... @ for files, / for commands';
export const FOLLOW_UP_PLACEHOLDER = 'Send a follow-up... @ for files, / for commands';
const MAX_INPUT_LINES = 5;
const screenMargin = (width: number): number => (width < 12 ? 0 : width < 20 ? 1 : 2);
const KEY_HINTS: readonly (readonly [string, string])[] = [
  ['tab', 'mode'],
  ['ctrl+r', 'sessions'],
  ['ctrl+k', 'commands'],
  ['?', 'help'],
];

const mono = (state: ScreenState): boolean => state.theme.depth === 'none';

const chip = (state: ScreenState, key: string): Line =>
  mono(state) ? [seg(`[${key}]`, 'text')] : [seg(` ${key} `, 'text', { bg: 'chip' })];

const keyHint = (state: ScreenState, key: string, label: string): Line => [
  ...chip(state, key),
  space(1),
  seg(label, 'muted'),
];

const rule = (width: number, tone: Tone = 'border'): Line => [
  seg('─'.repeat(Math.max(0, width)), tone),
];

const brand = (state: ScreenState, version: boolean): Line => [
  ...robotIcon(),
  space(1),
  seg('freecode', 'text', { bold: true }),
  ...(version ? [space(1), seg(`v${state.version}`, 'muted')] : []),
];

const modeOption = (state: ScreenState, icon: string, label: string, active: boolean): Line => {
  if (!active) return [seg(` ${icon} ${label} `, 'muted')];
  if (mono(state)) return [seg(`[${icon} ${label}]`, 'mint', { bold: true })];
  return [seg(` ${icon} ${label} `, 'mint', { bold: true, bg: 'pill' })];
};

const modeToggle = (state: ScreenState, compact: boolean): Line => {
  const full = state.mode === 'fullscreen';
  const options = compact
    ? modeOption(state, full ? '⤢' : '›_', full ? 'Fullscreen' : 'TTY', true)
    : [
        ...modeOption(state, '⤢', 'Fullscreen', full),
        space(1),
        ...modeOption(state, '›_', 'TTY', !full),
      ];
  return [...options, space(1), ...chip(state, 'F2')];
};

const placeLine = (state: ScreenState, room: number): Line => {
  const divider = seg('  │  ', 'border');
  const branch: Line =
    state.branch === null
      ? []
      : [space(2), seg('⎇ ', 'lavender'), seg(truncatePlain(state.branch, 24), 'lavender')];
  const fixed = lineWidth([divider]) + 2;
  const cwdRoom = (withBranch: boolean): number =>
    room - fixed - (withBranch ? lineWidth(branch) : 0);
  const withBranch = branch.length > 0 && cwdRoom(true) >= 8;
  const available = cwdRoom(withBranch);
  if (available < 6) return [];
  return [
    divider,
    seg('▭ ', 'muted'),
    seg(truncateStart(state.cwd, available), 'muted'),
    ...(withBranch ? branch : []),
  ];
};

const brandHeader = (state: ScreenState, width: number): Line => {
  const rights: readonly Line[] = [
    modeToggle(state, false),
    modeToggle(state, true),
    chip(state, 'F2'),
  ];
  for (const right of rights) {
    for (const version of [true, false]) {
      const left = brand(state, version);
      if (lineWidth(left) + lineWidth(right) + 1 <= width) {
        return spread(left, right, width);
      }
    }
  }
  return fitLine(brand(state, false), width);
};

const topBar = (state: ScreenState, width: number): Line => {
  const rights: readonly Line[] = [
    [...modeToggle(state, false), space(1)],
    [...modeToggle(state, true), space(1)],
    [...chip(state, 'F2'), space(1)],
  ];
  for (const right of rights) {
    for (const version of [true, false]) {
      const left: Line = [space(1), ...brand(state, version)];
      const room = width - lineWidth(left) - lineWidth(right) - 2;
      if (room < 0) continue;
      return spread([...left, ...placeLine(state, room)], right, width);
    }
  }
  return fitLine([space(1), ...brand(state, false)], width);
};

const statsLine = (state: ScreenState): Line => {
  const count = state.providers.length;
  const separator: Line = [seg(' │ ', 'border')];
  return joinLines(
    [
      [
        seg('●', count === 0 ? 'amber' : 'mint'),
        space(1),
        seg(`${count} provider${count === 1 ? '' : 's'}`, 'muted'),
      ],
      [seg(`${state.tokens.toLocaleString('en-US')} tokens`, 'muted')],
      [seg(state.cost, 'mint')],
    ],
    separator,
  );
};

const statusRight = (state: ScreenState): Line | null => {
  if (state.scrollOffset > 0) {
    return [seg(`↑ ${state.scrollOffset} lines`, 'amber'), seg(' · end ↓', 'muted')];
  }
  if (state.hint !== null) return [seg(state.hint, 'amber')];
  return null;
};

const keyHints = (state: ScreenState, width: number): Line => {
  const all = KEY_HINTS.map(([key, label]) => keyHint(state, key, label));
  const variants = all.map((_, drop) => joinLines(all.slice(drop), [space(2)]));
  return firstFit([...variants, []], width);
};

const bottomBar = (state: ScreenState, width: number): Line => {
  const activity = activityBadge(state, Math.max(1, width - 2));
  if (activity !== null) {
    const status = statusRight(state);
    return spread(
      [space(1), ...activity],
      status === null ? [space(1)] : [...status, space(1)],
      width,
    );
  }
  const left: Line = [space(1), ...statsLine(state)];
  const status = statusRight(state);
  const room = width - lineWidth(left) - 3;
  const right = status === null ? keyHints(state, room) : fitLine(status, Math.max(0, room));
  return spread(left, [...right, space(1)], width);
};

type VisualLine = { readonly start: number; readonly end: number };

const visualInputLines = (buffer: string, width: number): VisualLine[] => {
  const lines: VisualLine[] = [];
  let start = 0;
  let column = 0;
  for (const segment of segmentGraphemes(buffer)) {
    if (segment.text === '\n') {
      lines.push({ start, end: segment.start });
      start = segment.end;
      column = 0;
      continue;
    }
    if (column > 0 && column + segment.width > width) {
      lines.push({ start, end: segment.start });
      start = segment.start;
      column = 0;
    }
    column += segment.width;
  }
  lines.push({ start, end: buffer.length });
  return lines;
};

type ComposerStyle = 'roomy' | 'compact' | 'bare' | 'tty';

const routeChip = (state: ScreenState): Line => [
  seg('⇄ ', 'lavender'),
  seg(state.route, 'lavender'),
  seg(' ⌄', 'lavender'),
];

const toolbar = (state: ScreenState, width: number): Line => {
  const build: Line = [seg('⚒ ', 'mint'), seg('Build', 'mint', { bold: true })];
  const divider: Line = [seg('  │  ', 'border')];
  const send: Line = [seg('↵ ', 'muted'), seg('send', 'muted')];
  const lead: Line = [...build, ...divider, ...routeChip(state)];
  const variants: readonly (readonly [Line, Line])[] = [
    [lead, send],
    [lead, []],
    [build, []],
  ];
  const found = variants.find(([left, right]) => lineWidth(left) + lineWidth(right) + 1 <= width);
  return found === undefined ? fitLine(build, width) : spread(found[0], found[1], width);
};

const shortLane = (label: string): string => {
  const split = label.indexOf(', ');
  return split < 0 ? label : label.slice(split + 2);
};

const labelVariant = (prefix: Line, suffix: Line, label: string, maxWidth: number): Line | null => {
  const room = maxWidth - lineWidth(prefix) - lineWidth(suffix);
  if (room < 8) return null;
  const text = truncatePlain(label, room);
  if (text === '') return null;
  return [...prefix, seg(text, 'lavender'), ...suffix];
};

const activityBadge = (state: ScreenState, maxWidth: number): Line | null => {
  const activity = state.activity;
  if (activity === null) return null;
  const spinner: Line = [seg(activity.spinner, 'mint', { bold: true }), space(1)];
  const seconds: Line = [seg(`${activity.seconds}s`, 'muted')];
  const separator: Line = [seg(' · ', 'dim')];
  if (activity.stopping === true) {
    const square: Line = [seg('■', 'amber', { bold: true }), space(1)];
    const stopping = [seg('Stopping', 'text'), ...separator, seg('killing process', 'muted')];
    const variants: readonly Line[] = [
      [...square, ...stopping, ...separator, ...seconds],
      [...square, seg('Stopping', 'text'), ...separator, ...seconds],
      [...square, ...seconds],
      [seg('■', 'amber', { bold: true })],
    ];
    const fitted = variants.find((line) => lineWidth(line) <= maxWidth);
    if (fitted !== undefined) return fitted;
    return (
      labelVariant(
        [...square, seg('Stopping', 'text'), ...separator],
        [...separator, ...seconds],
        'killing process',
        maxWidth,
      ) ?? null
    );
  }
  const escStop: Line = [space(2), ...keyHint(state, 'esc', 'stop')];
  const escOnly: Line = [space(2), ...chip(state, 'esc')];
  const raw = activity.label.trim();
  const label = shortLane(raw === '' ? 'routing' : raw);
  const exact: readonly Line[] = [
    [
      ...spinner,
      seg('Working', 'text'),
      ...separator,
      seg(label, 'lavender'),
      ...separator,
      ...seconds,
      ...escStop,
    ],
    [...spinner, seg(label, 'lavender'), ...separator, ...seconds, ...escStop],
    [...spinner, seg(label, 'lavender'), ...separator, ...seconds, ...escOnly],
  ];
  const direct: readonly Line[] = [
    [...spinner, ...seconds, ...escStop],
    [...spinner, ...seconds, ...escOnly],
    [...spinner, ...seconds],
    [seg(activity.spinner, 'mint', { bold: true })],
  ];
  const exactMatch = exact.find((line) => lineWidth(line) <= maxWidth);
  if (exactMatch !== undefined) return exactMatch;
  const truncated = [
    labelVariant(
      [...spinner, seg('Working', 'text'), ...separator],
      [...separator, ...seconds, ...escStop],
      label,
      maxWidth,
    ),
    labelVariant(spinner, [...separator, ...seconds, ...escStop], label, maxWidth),
    labelVariant(spinner, [...separator, ...seconds, ...escOnly], label, maxWidth),
  ].find((line): line is Line => line !== null);
  if (truncated !== undefined) return truncated;
  return direct.find((line) => lineWidth(line) <= maxWidth) ?? null;
};

const composer = (
  state: ScreenState,
  width: number,
  style: ComposerStyle,
  maxLines: number,
  placeholder: string,
): Block => {
  const bar = (style === 'roomy' || style === 'compact') && width >= 12;
  const lead: Line =
    width <= 2
      ? [seg('❯', 'mint', { bold: true })]
      : bar
        ? [seg('▎', 'mint'), space(2), seg('❯', 'mint', { bold: true }), space(1)]
        : [seg('❯', 'mint', { bold: true }), space(1)];
  const leadWidth = lineWidth(lead);
  const textWidth = Math.max(1, width - leadWidth - 2);
  const { buffer, cursor } = state.input;
  const visual = visualInputLines(buffer, textWidth);
  let cursorLine = 0;
  visual.forEach((line, index) => {
    if (line.start <= cursor) cursorLine = index;
  });
  const visible = Math.max(1, Math.min(MAX_INPUT_LINES, maxLines));
  const first = Math.max(
    0,
    Math.min(cursorLine - Math.floor(visible / 2), visual.length - visible),
  );
  const window = visual.slice(first, first + visible);
  const current = visual[cursorLine] ?? { start: 0, end: 0 };
  const cursorColumn = Math.min(textWidth, visibleWidth(buffer.slice(current.start, cursor)));
  const showPlaceholder = buffer === '';
  const inputLines: Line[] = window.map((line, index) => {
    const prefix =
      index === 0 ? lead : bar ? [seg('▎', 'mint'), space(leadWidth - 1)] : [space(leadWidth)];
    const tail = showPlaceholder
      ? [space(1), seg(truncatePlain(placeholder, textWidth - 1), 'dim')]
      : [seg(buffer.slice(line.start, line.end), 'text')];
    return prefix.concat(tail);
  });
  const pad: Line = bar ? [seg('▎', 'mint')] : [];
  const topPad: Line = pad;
  const tools: Line = bar
    ? [seg('▎', 'mint'), space(2), ...toolbar(state, Math.max(1, width - 5))]
    : toolbar(state, width);
  const layout: Record<ComposerStyle, readonly Line[]> = {
    roomy: [topPad, ...inputLines, pad, tools, pad],
    compact: [topPad, ...inputLines, tools, pad],
    bare: [...inputLines],
    tty: [...inputLines, [], tools],
  };
  const top = style === 'roomy' || style === 'compact' ? 1 : 0;
  const lines = layout[style].map((line) =>
    bar ? onSurface(padLine(line, width), 'card') : padLine(line, width),
  );
  return {
    lines,
    cursor: { row: top + cursorLine - first, col: leadWidth + cursorColumn },
  };
};

const heroBlock = (state: ScreenState, width: number, big: boolean): Block => {
  const isMono = mono(state);
  if (big && width >= 79) {
    return {
      lines: pixelLines(heroArt(), isMono).map((line) => centerLine(line, width)),
      cursor: null,
    };
  }
  if (big && width >= 32) {
    const robot = pixelLines(ROBOT, isMono);
    const lines = robot.map((line, index) => {
      const label: Line =
        index === 2
          ? [seg('freecode', 'mint', { bold: true })]
          : index === 3
            ? [seg(`v${state.version}`, 'muted')]
            : [];
      return centerLine(padLine([...line, space(3), ...label], 30), width);
    });
    return { lines, cursor: null };
  }
  return {
    lines: [centerLine([...robotIcon(), space(1), seg('freecode', 'mint', { bold: true })], width)],
    cursor: null,
  };
};

const tagline = (width: number): Block => ({
  lines: [
    centerLine([seg('One CLI. Multiple agents. ', 'muted'), seg('Free forever.', 'mint')], width),
  ],
  cursor: null,
});

const recentBlock = (state: ScreenState, width: number): Block => {
  const sessions = state.recent ?? [];
  const end: Line = [space(1), seg('View all', 'muted'), space(1), ...chip(state, 'ctrl+r')];
  const start: Line = [seg('↺ ', 'muted'), seg('Recent sessions', 'muted'), space(1)];
  const fill = width - lineWidth(start) - lineWidth(end);
  const header = fill >= 3 ? [...start, ...rule(fill), ...end] : fitLine(start, width);
  const rows: Line[] = sessions.map((session) =>
    spread(
      [seg('▢ ', 'dim'), seg(truncatePlain(session.title, Math.max(4, width - 16)), 'text')],
      [seg(session.when, 'muted')],
      width,
    ),
  );
  const empty: Line[] = rows.length === 0 ? [[seg('No sessions yet', 'dim')]] : [];
  return { lines: [header, ...rows, ...empty], cursor: null };
};

const blank = (count = 1): Block => ({
  lines: Array.from({ length: count }, () => []),
  cursor: null,
});

const stack = (blocks: readonly Block[]): Block => {
  const lines: Line[] = [];
  const activities: ActivityHit[] = [];
  let cursor: Cursor | null = null;
  for (const block of blocks) {
    const base = lines.length;
    if (block.cursor !== null) {
      cursor = { row: base + block.cursor.row, col: block.cursor.col };
    }
    lines.push(...block.lines);
    for (const hit of block.activities ?? []) {
      activities.push({ row: base + hit.row, group: hit.group });
    }
  }
  return { lines, cursor, activities };
};

const shift = (block: Block, left: number): Block => ({
  lines: block.lines.map((line) => indent(line, left)),
  cursor: block.cursor === null ? null : { row: block.cursor.row, col: block.cursor.col + left },
  ...(block.activities === undefined ? {} : { activities: block.activities }),
});

const columnWidth = (width: number, max: number): number =>
  Math.max(1, Math.min(max, width - screenMargin(width) * 2));

const homeBody = (state: ScreenState, width: number, height: number): Block => {
  const card = columnWidth(width, 80);
  const left = Math.floor((width - card) / 2);
  const box = (block: Block): Block => shift(block, left);
  const roomy = box(
    composer(state, card, 'roomy', Math.max(1, Math.min(MAX_INPUT_LINES, height - 4)), PLACEHOLDER),
  );
  const compact = box(
    composer(
      state,
      card,
      'compact',
      Math.max(1, Math.min(MAX_INPUT_LINES, height - 3)),
      PLACEHOLDER,
    ),
  );
  const recent = state.recent === null ? null : box(recentBlock(state, card));
  const withRecent = (blocks: readonly Block[]): Block[] =>
    recent === null ? [...blocks] : [...blocks, blank(), recent];
  const setupHint: Block | null =
    state.providers.length === 0
      ? {
          lines: [centerLine([seg('No providers ready. Run freecode setup.', 'amber')], width)],
          cursor: null,
        }
      : null;
  const afterHero = setupHint === null ? [blank()] : [blank(), setupHint, blank()];
  const afterTagline = setupHint === null ? [blank()] : [blank(), setupHint, blank()];
  const candidates: readonly Block[] = [
    stack(
      withRecent([heroBlock(state, width, true), blank(), tagline(width), ...afterTagline, roomy]),
    ),
    stack([heroBlock(state, width, true), blank(), tagline(width), ...afterTagline, roomy]),
    stack(withRecent([heroBlock(state, width, false), ...afterHero, roomy])),
    stack([heroBlock(state, width, false), ...afterHero, roomy]),
    stack([heroBlock(state, width, false), ...afterHero, compact]),
    setupHint === null ? compact : stack([setupHint, blank(), compact]),
    compact,
  ];
  const chosen = candidates.find((block) => block.lines.length <= height) ?? compact;
  const top = Math.max(0, Math.floor((height - chosen.lines.length) * 0.45));
  return stack([blank(top), chosen]);
};

type Body = Block & {
  readonly maxScroll: number;
  readonly viewport: number;
  readonly scroll: number;
};

const agentParts = (pick: string | null): { readonly name: string; readonly model: string } => {
  const label = pick ?? 'freecode';
  const split = label.indexOf(', ');
  if (split < 0) return { name: label, model: 'auto' };
  return { name: label.slice(0, split), model: label.slice(split + 2) };
};

const assistantHeaderLine = (pick: string | null, width: number): Line => {
  const { name, model } = agentParts(pick);
  return fitLine(
    [
      ...robotIcon(),
      space(1),
      seg(name, 'mint', { bold: true }),
      space(2),
      seg('Build', 'muted'),
      seg(' · ', 'dim'),
      seg(model, 'dim'),
    ],
    width,
  );
};

const pushGap = (lines: Line[], origins: number[], origin: number): void => {
  if (lines.length === 0) return;
  const last = lines.at(-1);
  if (last !== undefined && lineWidth(last) > 0) {
    lines.push([]);
    origins.push(origin);
  }
};

const pushLines = (
  lines: Line[],
  origins: number[],
  more: readonly Line[],
  origin: number,
): void => {
  for (const line of more) {
    lines.push(line);
    origins.push(origin);
  }
};

const activityBlock = (run: readonly Entry[], width: number, expanded: boolean): Line[] => {
  const summary = activitySummary(run);
  if (summary === '') return [];
  const head: Line = [
    space(2),
    seg(expanded ? '- ' : '+ ', 'mint', { bold: true }),
    seg(summary, 'muted'),
  ];
  if (!expanded) return [head];
  const lastTool = run.findLastIndex((entry) => entry.kind === 'tool');
  const detail = run.flatMap((entry, index) => {
    if (entry.kind === 'thought') return entryLines(entry, width, false);
    if (entry.kind === 'tool') return entryLines(entry, width, index === lastTool);
    return [];
  });
  return [head, ...detail];
};

const chatTranscriptLayout = (
  entries: readonly Entry[],
  width: number,
  pick: string | null,
  thinking: ThinkingMode,
  expandedGroups: readonly number[] = [],
): TranscriptLayout => {
  const visible = entries.filter(
    (entry) =>
      !(entry.kind === 'notice' && entry.text.startsWith('⇄ ')) &&
      !(entry.kind === 'success' && entry.text.startsWith('done on ')) &&
      !(thinking === 'hidden' && entry.kind === 'thought'),
  );
  const lines: Line[] = [];
  const origins: number[] = [];
  const activities: { readonly line: number; readonly group: number }[] = [];
  let group = 0;
  let header = false;
  let shownLane: string | null = null;
  let flow: 'activity' | 'text' | null = null;
  const openAssistant = (origin: number, lane: string | null): boolean => {
    const laneChanged = lane !== null && shownLane !== null && lane !== shownLane;
    if (!header && (!laneChanged || shownLane === null)) return false;
    const label = lane ?? pick ?? shownLane;
    pushGap(lines, origins, origin);
    lines.push(assistantHeaderLine(label, width));
    origins.push(origin);
    header = false;
    shownLane = label;
    return true;
  };
  let index = 0;
  while (index < visible.length) {
    const entry = visible[index];
    if (entry === undefined) {
      index += 1;
      continue;
    }
    if (isActivityEntry(entry)) {
      let end = index + 1;
      while (end < visible.length) {
        const next = visible[end];
        if (next === undefined || !isActivityEntry(next)) break;
        end += 1;
      }
      const currentGroup = group;
      group += 1;
      const expanded = thinking === 'expanded' || expandedGroups.includes(currentGroup);
      const block = activityBlock(visible.slice(index, end), width, expanded);
      const lane = entry.lane ?? null;
      const origin = index;
      index = end;
      if (block.length > 0) {
        if (!openAssistant(origin, lane) && flow === null) pushGap(lines, origins, origin);
        const line = lines.length;
        pushLines(lines, origins, block, origin);
        activities.push({ line, group: currentGroup });
        flow = 'activity';
      }
      continue;
    }
    const origin = index;
    index += 1;
    const lane = entry.lane ?? null;
    if (entry.kind === 'user') {
      pushGap(lines, origins, origin);
      pushLines(lines, origins, entryLines(entry, width, false), origin);
      header = true;
      shownLane = null;
      flow = null;
      continue;
    }
    if (entry.kind === 'assistant') {
      if (!openAssistant(origin, lane) && flow === null) pushGap(lines, origins, origin);
      pushLines(lines, origins, entryLines(entry, width, false), origin);
      flow = 'text';
      continue;
    }
    if (entry.kind === 'receipt') {
      if (!openAssistant(origin, lane)) pushGap(lines, origins, origin);
      pushLines(lines, origins, entryLines(entry, width, false), origin);
      flow = null;
      continue;
    }
    if (entry.kind === 'heading' || entry.kind === 'raw') {
      if (!openAssistant(origin, lane)) pushGap(lines, origins, origin);
      pushLines(lines, origins, entryLines(entry, width, false), origin);
      flow = null;
      continue;
    }
    if (entry.kind === 'dim') {
      pushGap(lines, origins, origin);
      if (entry.text.trim() !== '') {
        pushLines(lines, origins, entryLines(entry, width, false), origin);
      }
      flow = null;
      continue;
    }
    pushGap(lines, origins, origin);
    pushLines(lines, origins, entryLines(entry, width, false), origin);
    flow = null;
  }
  return { lines, origins, activities };
};

const ttyTranscriptLayout = (
  entries: readonly Entry[],
  width: number,
  thinking: ThinkingMode,
  expandedGroups: readonly number[] = [],
): TranscriptLayout => {
  const visible =
    thinking === 'hidden' ? entries.filter((entry) => entry.kind !== 'thought') : entries;
  const lines: Line[] = [];
  const origins: number[] = [];
  const activities: { readonly line: number; readonly group: number }[] = [];
  let group = 0;
  let index = 0;
  while (index < visible.length) {
    const entry = visible[index];
    if (entry === undefined) {
      index += 1;
      continue;
    }
    if (isActivityEntry(entry)) {
      let end = index + 1;
      while (end < visible.length) {
        const next = visible[end];
        if (next === undefined || !isActivityEntry(next)) break;
        end += 1;
      }
      const currentGroup = group;
      group += 1;
      const expanded = thinking === 'expanded' || expandedGroups.includes(currentGroup);
      const block = activityBlock(visible.slice(index, end), width, expanded);
      if (block.length > 0) {
        const line = lines.length;
        pushLines(lines, origins, block, index);
        activities.push({ line, group: currentGroup });
      }
      index = end;
      continue;
    }
    pushLines(lines, origins, entryLines(entry, width, false, true), index);
    if (entry.kind === 'user') {
      lines.push([]);
      origins.push(index);
    }
    index += 1;
  }
  return { lines, origins, activities };
};

export const screenTranscriptLayout = (
  entries: readonly Entry[],
  width: number,
  mode: Mode,
  pick: string | null,
  thinking: ThinkingMode = 'summary',
  expandedGroups: readonly number[] = [],
): TranscriptLayout =>
  mode === 'fullscreen'
    ? chatTranscriptLayout(entries, width, pick, thinking, expandedGroups)
    : ttyTranscriptLayout(entries, width, thinking, expandedGroups);

export const screenTranscriptLines = (
  entries: readonly Entry[],
  width: number,
  mode: Mode,
  pick: string | null,
  thinking: ThinkingMode = 'summary',
  expandedGroups: readonly number[] = [],
): Line[] => screenTranscriptLayout(entries, width, mode, pick, thinking, expandedGroups).lines;

const transcriptWindow = (
  state: ScreenState,
  width: number,
  height: number,
): {
  readonly lines: Line[];
  readonly maxScroll: number;
  readonly scroll: number;
  readonly activities: readonly ActivityHit[];
} => {
  const layout = screenTranscriptLayout(
    state.entries,
    width,
    state.mode,
    state.pick,
    state.thinking ?? 'summary',
    state.expandedActivities ?? [],
  );
  const viewport = Math.max(0, height);
  const compact = viewport > 0 && viewport <= 3;
  const all = compact ? layout.lines.filter((line) => lineWidth(line) > 0) : layout.lines;
  const origins = compact
    ? layout.origins.filter((_, index) => lineWidth(layout.lines[index] ?? []) > 0)
    : layout.origins;
  const maxScroll = Math.max(0, all.length - viewport);
  let scroll = Math.min(maxScroll, Math.max(0, state.scrollOffset));
  const anchor = state.anchorEntry ?? null;
  if (anchor !== null && viewport > 0) {
    const found = origins.findIndex((origin) => origin >= anchor);
    const offset = found < 0 ? maxScroll : all.length - viewport - found;
    scroll = Math.min(maxScroll, Math.max(0, offset));
  }
  const end = all.length - scroll;
  const start = Math.max(0, end - viewport);
  const lines = all.slice(start, end);
  const activities = (layout.activities ?? [])
    .filter((hit) => hit.line >= start && hit.line < end)
    .map((hit) => ({ row: hit.line - start, group: hit.group }));
  const filler = Array.from({ length: viewport - lines.length }, (): Line => []);
  return { lines: [...lines, ...filler], maxScroll, scroll, activities };
};

const pickerBlock = (
  state: ScreenState,
  picker: PickerView,
  width: number,
  height: number,
  card: boolean,
): Block => {
  const inner = card ? Math.max(1, width - 2) : width;
  const surface = (line: Line): Line =>
    card
      ? onSurface(padLine([seg('▎', 'mint'), space(1), ...line], width), 'card')
      : padLine(line, width);
  const title = spread(
    [seg(picker.title, 'mint', { bold: true })],
    [...keyHint(state, 'esc', 'close'), space(1)],
    inner,
  );
  const query: Line = [
    seg('❯ ', 'mint', { bold: true }),
    picker.query === '' ? seg(picker.placeholder, 'dim') : seg(picker.query, 'text'),
  ];
  const listHeight = Math.max(0, height - 4 - (card ? 2 : 0));
  const first =
    listHeight === 0
      ? 0
      : Math.max(0, Math.min(picker.index - listHeight + 1, picker.items.length - listHeight));
  const labelWidth = Math.min(
    24,
    picker.items.reduce((widest, item) => Math.max(widest, visibleWidth(item.label)), 0),
  );
  const items: Line[] =
    listHeight === 0
      ? []
      : picker.items.slice(first, first + listHeight).map((item, offset) => {
          const selected = first + offset === picker.index;
          const label = truncatePlain(item.label, labelWidth);
          const body: Line = [
            seg(selected ? '▸ ' : '  ', 'mint', { bold: true }),
            seg(label, selected ? 'mint' : 'text', { bold: selected }),
            space(labelWidth - visibleWidth(label) + 2),
            seg(item.detail, 'muted'),
          ];
          const line = spread(body, [seg(item.aside, 'muted'), space(1)], inner);
          return selected && !mono(state) ? onSurface(padLine(line, inner), 'pill') : line;
        });
  const list =
    listHeight === 0 ? [] : items.length === 0 ? [[space(2), seg(picker.empty, 'dim')]] : items;
  const content = [title, query, rule(inner), ...list];
  const edge = onSurface(padLine([seg('▎', 'mint'), space(1), ...rule(inner)], width), 'card');
  const lines = card
    ? [
        edge,
        ...Array.from(
          { length: Math.max(0, height - 2) },
          (_, index): Line => content[index] ?? [],
        ).map(surface),
        edge,
      ]
    : content.slice(0, Math.max(1, height)).map(surface);
  const queryWidth = picker.query === '' ? 0 : Math.min(inner - 2, visibleWidth(picker.query));
  const maxRow = Math.max(0, lines.length - 1);
  return {
    lines,
    cursor: {
      row: Math.min(card ? 2 : 1, maxRow),
      col: Math.max(0, (card ? 2 : 0) + 2 + Math.max(0, queryWidth)),
    },
  };
};

const chatHeaderLine = (entries: readonly Entry[], width: number): Line => {
  const user = entries.find((entry) => entry.kind === 'user');
  const title = (user?.text ?? '').replace(/\s+/gu, ' ').trim();
  if (title === '') {
    return fitLine(
      [seg('← ', 'mint', { bold: true }), seg('New session', 'mint', { bold: true })],
      width,
    );
  }
  return fitLine(
    [
      seg('← ', 'mint', { bold: true }),
      seg('New session', 'mint', { bold: true }),
      space(3),
      seg(truncatePlain(title, Math.max(8, width - 18)), 'text', { bold: true }),
    ],
    width,
  );
};

type ChatCandidate = {
  readonly header: Block;
  readonly style: 'roomy' | 'compact' | 'bare';
  readonly gap: number;
  readonly minViewport: number;
};

const chatFullscreenBody = (state: ScreenState, width: number, height: number): Body => {
  const margin = screenMargin(width);
  const column = Math.max(1, width - margin * 2);
  const headerFull: Block = {
    lines: [[], chatHeaderLine(state.entries, column), rule(column), []],
    cursor: null,
  };
  const headerCompact: Block = {
    lines: [chatHeaderLine(state.entries, column)],
    cursor: null,
  };
  const headerNone: Block = { lines: [], cursor: null };
  const candidates: readonly ChatCandidate[] = [
    { header: headerFull, style: 'roomy', gap: 1, minViewport: 4 },
    { header: headerCompact, style: 'roomy', gap: 1, minViewport: 5 },
    { header: headerNone, style: 'roomy', gap: 1, minViewport: 3 },
    { header: headerNone, style: 'compact', gap: 1, minViewport: 2 },
    { header: headerNone, style: 'compact', gap: 0, minViewport: 1 },
    { header: headerNone, style: 'bare', gap: 0, minViewport: 0 },
  ];
  const build = (candidate: ChatCandidate): Body | null => {
    const gapLines: readonly Line[] = Array.from({ length: candidate.gap }, (): Line => []);
    const gapCount = gapLines.length;
    const overhead = candidate.style === 'roomy' ? 4 : candidate.style === 'compact' ? 3 : 0;
    const maxLines = Math.max(
      1,
      Math.min(
        MAX_INPUT_LINES,
        height - candidate.header.lines.length - gapCount - overhead - candidate.minViewport,
      ),
    );
    const input = composer(state, column, candidate.style, maxLines, FOLLOW_UP_PLACEHOLDER);
    const viewport = height - candidate.header.lines.length - gapCount - input.lines.length;
    if (viewport < candidate.minViewport || viewport < 0) return null;
    const transcript = transcriptWindow(state, column, viewport);
    const gapBlocks = gapCount > 0 ? [{ lines: gapLines, cursor: null }] : [];
    const body = stack([
      candidate.header,
      { lines: transcript.lines, cursor: null, activities: transcript.activities },
      ...gapBlocks,
      input,
    ]);
    return {
      ...shift(body, margin),
      maxScroll: transcript.maxScroll,
      viewport,
      scroll: transcript.scroll,
    };
  };
  for (const candidate of candidates) {
    const body = build(candidate);
    if (body !== null) return body;
  }
  return {
    ...shift({ lines: [], cursor: { row: 0, col: 0 } }, margin),
    maxScroll: 0,
    viewport: 0,
    scroll: 0,
  };
};

const fullscreenBody = (state: ScreenState, width: number, height: number): Body => {
  const picker = state.picker;
  if (picker !== null) {
    const panelWidth = columnWidth(width, 76);
    const panelHeight = Math.max(1, Math.min(height, picker.items.length + 6));
    const panel = shift(
      pickerBlock(state, picker, panelWidth, panelHeight, true),
      Math.max(0, Math.floor((width - panelWidth) / 2)),
    );
    const top = Math.max(0, Math.floor((height - panel.lines.length) * 0.4));
    return { ...stack([blank(top), panel]), maxScroll: 0, viewport: 0, scroll: 0 };
  }
  if (state.entries.length === 0) {
    return { ...homeBody(state, width, height), maxScroll: 0, viewport: 0, scroll: 0 };
  }
  return chatFullscreenBody(state, width, height);
};

const fullscreenTinyRows = (
  state: ScreenState,
  width: number,
  height: number,
): { rows: Row[]; body: Body } => {
  const margin = screenMargin(width);
  const column = Math.max(1, width - margin * 2);
  const placeholder = state.entries.length === 0 ? PLACEHOLDER : FOLLOW_UP_PLACEHOLDER;
  const input = composer(state, column, 'bare', 1, placeholder);
  const inputCursor = input.cursor ?? { row: 0, col: 0 };
  const inputLine = input.lines[0] ?? [];
  const rows: Row[] = [];
  if (height <= 1) {
    rows.push({ line: indent(inputLine, margin), base: 'panel' });
    return {
      rows,
      body: {
        lines: [],
        cursor: { row: 0, col: margin + inputCursor.col },
        maxScroll: 0,
        viewport: 0,
        scroll: 0,
      },
    };
  }
  if (height === 2) {
    let content: Line = [];
    let cursor: Cursor = { row: 1, col: margin + inputCursor.col };
    let maxScroll = 0;
    let viewport = 0;
    let scroll = 0;
    if (state.picker !== null) {
      const picker = pickerBlock(state, state.picker, column, 1, false);
      const pickerCursor = picker.cursor ?? { row: 0, col: 0 };
      content = picker.lines[0] ?? [];
      cursor = { row: 0, col: margin + pickerCursor.col };
    } else if (state.entries.length > 0) {
      const transcript = transcriptWindow(state, column, 1);
      content = transcript.lines[0] ?? [];
      maxScroll = transcript.maxScroll;
      viewport = 1;
      scroll = transcript.scroll;
    } else {
      content = centerLine(
        [seg('One CLI. Multiple agents. ', 'muted'), seg('Free forever.', 'mint')],
        column,
      );
    }
    rows.push({ line: indent(content, margin), base: 'ink' });
    rows.push({ line: indent(inputLine, margin), base: 'panel' });
    return {
      rows,
      body: { lines: [], cursor, maxScroll, viewport, scroll },
    };
  }
  rows.push({ line: topBar(state, width), base: 'panel' });
  const area = height - 2;
  let middle: Line[] = [];
  let maxScroll = 0;
  let viewport = 0;
  let scroll = 0;
  let pickerCursor: Cursor | null = null;
  if (state.picker !== null) {
    const picker = pickerBlock(state, state.picker, column, area, false);
    middle = Array.from({ length: area }, (_, index) => picker.lines[index] ?? []);
    pickerCursor = picker.cursor ?? { row: 0, col: 0 };
  } else if (state.entries.length > 0) {
    const transcript = transcriptWindow(state, column, area);
    middle = transcript.lines;
    maxScroll = transcript.maxScroll;
    viewport = area;
    scroll = transcript.scroll;
  } else {
    middle = Array.from({ length: area }, (_, index) =>
      index === 0 && area >= 2
        ? centerLine(
            [seg('One CLI. Multiple agents. ', 'muted'), seg('Free forever.', 'mint')],
            column,
          )
        : [],
    );
  }
  for (const line of middle) rows.push({ line: indent(line, margin), base: 'ink' });
  rows.push({ line: indent(inputLine, margin), base: 'panel' });
  const cursor =
    pickerCursor !== null
      ? {
          row: 1 + Math.min(area - 1, Math.max(0, pickerCursor.row)),
          col: margin + pickerCursor.col,
        }
      : { row: height - 1, col: margin + inputCursor.col };
  return {
    rows,
    body: { lines: [], cursor, maxScroll, viewport, scroll },
  };
};

type TtySpec = {
  readonly header: readonly Line[];
  readonly footerLines: number;
  readonly input: Block;
  readonly gap: number;
};

const ttyRows = (state: ScreenState, width: number, height: number): Body => {
  const margin = screenMargin(width);
  const inner = Math.max(1, width - margin * 2);
  const placeholder = state.entries.length === 0 ? PLACEHOLDER : FOLLOW_UP_PLACEHOLDER;
  const headerFull: readonly Line[] = [
    brandHeader(state, inner),
    [],
    fitLine(statsLine(state), inner),
    rule(inner),
  ];
  const headerCompact: readonly Line[] = [
    brandHeader(state, inner),
    fitLine(statsLine(state), inner),
    rule(inner),
  ];
  const headerMid: readonly Line[] = [brandHeader(state, inner)];
  const spec: TtySpec = (() => {
    if (height >= 16) {
      const maxLines = Math.max(
        1,
        Math.min(MAX_INPUT_LINES, height - headerFull.length - 2 - 1 - 2 - 2),
      );
      return {
        header: headerFull,
        footerLines: 2,
        input: composer(state, inner, 'tty', maxLines, placeholder),
        gap: 1,
      };
    }
    if (height >= 12) {
      const maxLines = Math.max(
        1,
        Math.min(MAX_INPUT_LINES, height - headerCompact.length - 1 - 1 - 2 - 2),
      );
      return {
        header: headerCompact,
        footerLines: 1,
        input: composer(state, inner, 'tty', maxLines, placeholder),
        gap: 1,
      };
    }
    if (height >= 6) {
      return {
        header: headerMid,
        footerLines: 1,
        input: composer(state, inner, 'bare', 1, placeholder),
        gap: height >= 8 ? 1 : 0,
      };
    }
    const tinyHeader =
      state.entries.length === 0 && state.picker === null && height >= 3
        ? [brandHeader(state, inner)]
        : [];
    return {
      header: tinyHeader,
      footerLines: 0,
      input: composer(state, inner, 'bare', 1, placeholder),
      gap: 0,
    };
  })();
  const footerFor = (viewState: ScreenState): readonly Line[] => {
    if (spec.footerLines === 0) return [];
    const activity = activityBadge(viewState, inner);
    const footerStatus = statusRight(viewState);
    const footerLine =
      activity ??
      (footerStatus === null ? keyHints(viewState, inner) : fitLine(footerStatus, inner));
    return spec.footerLines === 2 ? [rule(inner), footerLine] : [footerLine];
  };
  const gapLines: readonly Line[] = Array.from({ length: spec.gap }, (): Line => []);
  const gapCount = gapLines.length;
  const room = Math.max(
    0,
    height - spec.header.length - spec.footerLines - spec.input.lines.length - gapCount,
  );
  const inputCursor = spec.input.cursor ?? { row: 0, col: 0 };
  if (state.picker !== null) {
    const picker = pickerBlock(state, state.picker, inner, Math.max(1, room), false);
    const pickerCursor = picker.cursor ?? { row: 0, col: 0 };
    const content = Array.from({ length: room }, (_, index) => picker.lines[index] ?? []);
    const cursor: Cursor =
      room > 0
        ? {
            row: spec.header.length + Math.min(room - 1, Math.max(0, pickerCursor.row)),
            col: pickerCursor.col,
          }
        : {
            row: spec.header.length + gapCount + inputCursor.row,
            col: inputCursor.col,
          };
    const lines: Line[] = [
      ...spec.header,
      ...content,
      ...gapLines,
      ...spec.input.lines,
      ...footerFor(state),
    ];
    return {
      ...shift({ lines: lines.slice(0, height), cursor }, margin),
      maxScroll: 0,
      viewport: 0,
      scroll: 0,
    };
  }
  if (state.entries.length === 0) {
    const lines: Line[] = [...spec.header, ...gapLines, ...spec.input.lines, ...footerFor(state)];
    const fill = Math.max(0, height - lines.length);
    lines.push(...Array.from({ length: fill }, (): Line => []));
    const cursor: Cursor = {
      row: spec.header.length + gapCount + inputCursor.row,
      col: inputCursor.col,
    };
    return {
      ...shift({ lines: lines.slice(0, height), cursor }, margin),
      maxScroll: 0,
      viewport: 0,
      scroll: 0,
    };
  }
  const transcript = transcriptWindow(state, inner, room);
  const viewState =
    transcript.scroll === state.scrollOffset
      ? state
      : { ...state, scrollOffset: transcript.scroll };
  const cursor: Cursor = {
    row: spec.header.length + room + gapCount + inputCursor.row,
    col: inputCursor.col,
  };
  const lines: Line[] = [
    ...spec.header,
    ...transcript.lines,
    ...gapLines,
    ...spec.input.lines,
    ...footerFor(viewState),
  ];
  const activities = transcript.activities.map((hit) => ({
    row: hit.row + spec.header.length,
    group: hit.group,
  }));
  return {
    ...shift({ lines: lines.slice(0, height), cursor, activities }, margin),
    maxScroll: transcript.maxScroll,
    viewport: room,
    scroll: transcript.scroll,
  };
};

const fullscreenRows = (
  state: ScreenState,
  width: number,
  height: number,
): { rows: Row[]; body: Body } => {
  if (height < 8) return fullscreenTinyRows(state, width, height);
  const bodyHeight = height - 4;
  const body = fullscreenBody(state, width, bodyHeight);
  const viewState =
    body.scroll === state.scrollOffset ? state : { ...state, scrollOffset: body.scroll };
  const rows: Row[] = [
    { line: topBar(viewState, width), base: 'panel' },
    { line: rule(width), base: 'ink' },
    ...Array.from({ length: bodyHeight }, (_, index): Row => ({
      line: body.lines[index] ?? [],
      base: 'ink',
    })),
    { line: rule(width), base: 'ink' },
    { line: bottomBar(viewState, width), base: 'panel' },
  ];
  const cursor =
    body.cursor === null
      ? null
      : {
          row: Math.max(0, Math.min(bodyHeight - 1, body.cursor.row)) + 2,
          col: body.cursor.col,
        };
  return {
    rows,
    body: {
      ...body,
      cursor,
      activities: (body.activities ?? []).map((hit) => ({ row: hit.row + 2, group: hit.group })),
    },
  };
};

const ttyLayout = (
  state: ScreenState,
  width: number,
  height: number,
): { rows: Row[]; body: Body } => {
  const body = ttyRows(state, width, height);
  const rows = Array.from({ length: height }, (_, index): Row => ({
    line: body.lines[index] ?? [],
    base: 'ink',
  }));
  return { rows, body };
};

export const transcriptWidth = (_mode: Mode, width: number): number =>
  Math.max(1, width - screenMargin(width) * 2);

export const renderScreen = (state: ScreenState): RenderedScreen => {
  const width = Math.max(1, Math.floor(state.width));
  const height = Math.max(1, Math.floor(state.height));
  const layout =
    state.mode === 'fullscreen'
      ? fullscreenRows(state, width, height)
      : ttyLayout(state, width, height);
  const cursor = layout.body.cursor ?? { row: height - 1, col: 0 };
  const visible = selectedRows(layout.rows.slice(0, height), state.selection ?? null);
  return {
    rows: visible.map((row) => emitRow(state.theme, row, width)),
    cursor: {
      row: Math.max(0, Math.min(height - 1, cursor.row)),
      col: Math.max(0, Math.min(width - 1, cursor.col)),
    },
    maxScroll: layout.body.maxScroll,
    viewport: layout.body.viewport,
    scrollOffset: layout.body.scroll,
    clickTargets: layout.body.activities ?? [],
  };
};
