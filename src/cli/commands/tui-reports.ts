import { ROLES, type Role } from '../../catalog/lanes.ts';
import { METRIC_LABELS } from '../../catalog/models.ts';
import type { Policy } from '../../engine/route.ts';
import { route, speedPenalty, tierOfModel } from '../../engine/route.ts';
import { TIER_NOTE, TIER_ORDER, TIER_TITLES } from '../../engine/tier.ts';
import type { Context } from '../context.ts';
import type { Entry, EntryKind } from '../tui/transcript.ts';
import { truncatePlain, visibleWidth, wrapPlain } from '../tui/text.ts';
import { fixed, until } from '../ui.ts';

const DEFAULT_WIDTH = 94;

const indentWrap = (prefix: string, text: string, width: number): string[] => {
  const rows = wrapPlain(`${prefix}${text}`, Math.max(1, width));
  const pad = ' '.repeat(prefix.length);
  return rows.map((line, index) => (index === 0 ? line : `${pad}${line}`));
};

const pushWrapped = (
  raw: (lines: readonly string[]) => void,
  text: string,
  width: number,
): void => {
  raw(wrapPlain(text, Math.max(1, width)));
};

export type Command = {
  readonly name: string;
  readonly args: string;
  readonly summary: string;
};

export const COMMANDS: readonly Command[] = [
  { name: '/help', args: '', summary: 'keys and commands' },
  { name: '/status', args: '', summary: 'lanes, buckets, health, and the pick for each role' },
  { name: '/route', args: '[role]', summary: 'routing decision for execute, review, or helper' },
  { name: '/models', args: '[id]', summary: 'model ranking, or one model score breakdown' },
  { name: '/scoring', args: '[id]', summary: 'same as /models' },
  { name: '/tiers', args: '', summary: 'model tier list, tier bonuses, and speed penalties' },
  { name: '/thinking', args: '', summary: 'cycle reasoning traces: grouped, hidden, expanded' },
  { name: '/lanes', args: '', summary: 'lane ids, models, roles, and readiness' },
  { name: '/pin', args: '<lane-id>', summary: 'pin the router to one lane' },
  { name: '/unpin', args: '', summary: 'clear the lane pin' },
  { name: '/history', args: '[id]', summary: 'recent sessions or one session journal' },
  { name: '/sessions', args: '', summary: 'pick a recent session to resume' },
  { name: '/resume', args: '[id]', summary: 'load a previous session transcript and context' },
  { name: '/cd', args: '<dir>', summary: 'change the working directory' },
  { name: '/clear', args: '', summary: 'clear the transcript and conversation context' },
  {
    name: '/copy',
    args: '[all|last|n]',
    summary: 'copy the last response, nth-last, or full transcript',
  },
  { name: '/setup', args: '', summary: 'how to connect more providers' },
  { name: '/quit', args: '', summary: 'leave freecode' },
];

const KEYS: readonly (readonly [string, string])[] = [
  ['enter', 'send the task'],
  ['ctrl+j', 'insert a newline'],
  ['tab', 'cycle the route: auto, then each ready lane'],
  ['f2', 'switch between Fullscreen and TTY'],
  ['ctrl+r', 'recent sessions'],
  ['ctrl+k', 'command palette'],
  ['ctrl+y', 'copy the last assistant response'],
  ['? or f1', 'this help (? on an empty prompt)'],
  ['@', 'pick a file at token start or after a space'],
  ['wheel, pgup/pgdn', 'scroll the transcript'],
  ['mouse drag', 'select text on screen and copy it on release'],
  ['shift/alt/ctrl+↑↓', 'scroll three lines'],
  ['end', 'back to the bottom and input line end'],
  ['esc', 'clear the selection; back to the bottom; stop a turn; clear the draft'],
  ['ctrl+c', 'copy a selection; stop a turn; on an empty prompt quit'],
  ['↑ ↓', 'history, or move lines in a multi-line draft'],
  ['ctrl+a/e/u/w', 'line start, line end, clear line, delete word'],
];

type Report = {
  readonly entries: Entry[];
  readonly add: (kind: EntryKind, text: string) => void;
  readonly raw: (lines: readonly string[]) => void;
};

const report = (): Report => {
  const entries: Entry[] = [];
  return {
    entries,
    add: (kind, text) => {
      entries.push({ kind, text });
    },
    raw: (lines) => {
      for (const line of lines) entries.push({ kind: line === '' ? 'dim' : 'raw', text: line });
    },
  };
};

const roleOf = (value: string): Role | null => ROLES.find((role) => role === value) ?? null;

export const cleanLine = (text: string): string =>
  text.replaceAll('\n', ' ').replace(/\s+/gu, ' ').trim();

export const helpReport = (): Entry[] => {
  const { entries, add, raw } = report();
  add('heading', 'how it works');
  raw([
    'freecode sends each task to the best ready free provider lane.',
    'Auto route scores ready lanes by quality, quota price, speed, and health.',
    'A rate or usage limit hands off context to the next lane quietly.',
    'The bar shows ready provider count, session tokens, and dollars saved.',
    'Click a + activity summary to expand or collapse its thoughts and tools.',
    '/thinking cycles grouped, hidden, and expanded traces.',
    '',
  ]);
  add('heading', 'keys');
  raw(KEYS.map(([key, summary]) => `${key.padEnd(20)} ${summary}`));
  raw(['']);
  add('heading', 'commands');
  raw(
    COMMANDS.map((command) => `${`${command.name} ${command.args}`.padEnd(20)} ${command.summary}`),
  );
  raw(['//<text>             send text that starts with a slash as a task', '']);
  return entries;
};

export const setupReport = (): Entry[] => {
  const { entries, raw } = report();
  raw([
    'Exit with /quit, then run:',
    '  freecode setup',
    '  freecode setup nim',
    '  freecode setup openrouter',
    '  freecode setup gemini',
    '  freecode setup acp',
    '',
  ]);
  return entries;
};

export const doctorReport = (): Entry[] => {
  const { entries, raw } = report();
  raw([
    'Exit with /quit, then run: freecode doctor',
    'It runs a live key check with OpenCode.',
    '',
  ]);
  return entries;
};

const sessionStamp = (startedAt: number): string =>
  new Date(startedAt).toISOString().slice(5, 16).replace('T', ' ');

export const statusReport = (
  context: Context,
  policy: Policy,
  cwd: string,
  width = DEFAULT_WIDTH,
): Entry[] => {
  const { entries, add, raw } = report();
  const now = context.now();
  const readiness = context.readiness();
  const lanes = context.catalog.lanes.lanes;
  const ready = lanes.filter((lane) => readiness[lane.id]?.ready === true).length;
  const world = context.world(now);
  add('heading', 'status');
  pushWrapped(
    raw,
    `ready ${ready} of ${lanes.length} · pinned ${policy.pinnedLane ?? 'none'} · cwd ${cwd}`,
    width,
  );
  raw(['']);
  for (const role of ROLES.filter((entry) => entry !== 'plan')) {
    const decision = route(policy, world, {
      role,
      now,
      currentLane: null,
      midTask: false,
      avoidFamily: null,
    });
    const chosen = decision.chosen;
    pushWrapped(
      raw,
      `${role.padEnd(8)} ${chosen === null ? 'no lane' : `${chosen.label}  V ${fixed(chosen.value)}`}`,
      width,
    );
  }
  const decision = route(policy, world, {
    role: 'execute',
    now,
    currentLane: null,
    midTask: false,
    avoidFamily: null,
  });
  raw(['', 'lanes:']);
  for (const candidate of decision.candidates) {
    const state = world.laneState(candidate.lane);
    const buckets = candidate.prices
      .map((price) => {
        const bucket = context.catalog.lanes.buckets.find((entry) => entry.id === price.bucket);
        if (price.remaining === null || bucket === undefined) return `${price.bucket} cap`;
        return `${price.bucket} ${fixed(price.remaining, 0)}/${fixed(bucket.capacity ?? 0, 0)} (${until(now, price.resetAt)})`;
      })
      .join(', ');
    const mark = state.ready ? '●' : '○';
    const why = state.ready ? '' : ` · ${state.why}`;
    const full = `${mark} ${candidate.lane.padEnd(20)} ${truncatePlain(candidate.label, 38).padEnd(38)} H ${fixed(candidate.health, 2)} · ${buckets}${why}`;
    if (visibleWidth(full) <= width) {
      raw([full]);
      continue;
    }
    raw([
      `${mark} ${candidate.lane.padEnd(20)} ${truncatePlain(candidate.label, Math.max(10, width - 24))}`,
    ]);
    raw(indentWrap('  ', `H ${fixed(candidate.health, 2)} · ${buckets}`, width));
    if (!state.ready) raw(indentWrap('  not ready: ', state.why, width));
  }
  raw(['']);
  return entries;
};

export const tiersReport = (context: Context, policy: Policy, width = DEFAULT_WIDTH): Entry[] => {
  const { entries, add, raw } = report();
  const scores = new Map(context.catalog.scores.map((score) => [score.id, score]));
  const models = new Map(context.catalog.models.models.map((model) => [model.id, model]));
  const readiness = context.readiness();
  const now = context.now();
  const decision = route(policy, context.world(now), {
    role: 'execute',
    now,
    currentLane: null,
    midTask: false,
    avoidFamily: null,
  });
  add('heading', 'tiers');
  pushWrapped(
    raw,
    `speedWeight ${fixed(policy.speedWeight, 0)} · default pick: ${decision.chosen?.label ?? 'no lane'}`,
    width,
  );
  raw(wrapPlain('Tier bonus: S +100, A +50, low +0 · role floors use base + tier bonus', width));
  raw(wrapPlain('V = (base + tier bonus) × H − bucket price − switch cost − speed penalty', width));
  raw(wrapPlain('speed penalty = speedWeight × (1 − lane.speed)', width));
  raw(['']);
  for (const tier of TIER_ORDER) {
    const rows = context.catalog.lanes.lanes
      .map((lane) => {
        const model = models.get(lane.model);
        const score = scores.get(lane.model);
        const base = score?.routable ?? 0;
        const bonus = policy.tierBonuses[tierOfModel(model)];
        const penalty = speedPenalty(policy, lane);
        return {
          lane,
          base,
          bonus,
          penalty,
          effective: base + bonus - penalty,
          tier: tierOfModel(model),
        };
      })
      .filter((row) => row.tier === tier)
      .toSorted((left, right) => right.effective - left.effective);
    if (rows.length === 0) continue;
    raw(wrapPlain(TIER_TITLES[tier], width));
    for (const row of rows) {
      const state = readiness[row.lane.id] ?? { ready: false, why: 'unknown' };
      const full = `${state.ready ? '●' : '○'} ${row.lane.id.padEnd(20)} ${truncatePlain(row.lane.label, 30).padEnd(30)} ${row.lane.roles.join(',').padEnd(18)} spd ${fixed(row.lane.speed, 2)}  base ${fixed(row.base)}  bonus ${fixed(row.bonus, 0)}  pen ${fixed(row.penalty)}  score ${fixed(row.effective)}${state.ready ? '' : `  ${state.why}`}`;
      if (visibleWidth(full) <= width) {
        raw([full]);
        continue;
      }
      raw([
        `${state.ready ? '●' : '○'} ${row.lane.id.padEnd(20)} ${truncatePlain(row.lane.label, Math.max(10, width - 24))}`,
      ]);
      raw(
        indentWrap(
          '  ',
          `spd ${fixed(row.lane.speed, 2)}  base ${fixed(row.base)}  bonus ${fixed(row.bonus, 0)}  pen ${fixed(row.penalty)}  score ${fixed(row.effective)}`,
          width,
        ),
      );
      raw(indentWrap('  roles ', row.lane.roles.join(','), width));
      if (!state.ready) raw(indentWrap('  not ready: ', state.why, width));
    }
    raw(['']);
  }
  raw(wrapPlain(TIER_NOTE, width));
  raw(
    wrapPlain(
      'S = Claude Sonnet 5.5, GLM 5.4, Kimi K3.1 Pro, DeepSeek V4.1 Flash · A = Grok 4.7, Gemini 3.8 Flash, Qwen 3.8 · low = Gemini 4 Hydrogen and all others.',
      width,
    ),
  );
  raw(
    wrapPlain(
      'Set "speedWeight": 0 in settings.json to rank only by tier and base quality.',
      width,
    ),
  );
  raw(['']);
  return entries;
};

export const routeReport = (
  context: Context,
  policy: Policy,
  argument: string,
  width = DEFAULT_WIDTH,
): Entry[] => {
  const { entries, add, raw } = report();
  const role = roleOf(argument === '' ? 'execute' : argument);
  if (role === null) {
    add('error', `route role must be one of ${ROLES.join(', ')}`);
    add('dim', '');
    return entries;
  }
  const now = context.now();
  const decision = route(policy, context.world(now), {
    role,
    now,
    currentLane: null,
    midTask: false,
    avoidFamily: null,
  });
  add('heading', `route · ${role}`);
  const eligible = decision.candidates.filter((candidate) => candidate.rejected === null);
  const rows = eligible.map((candidate, index) => {
    const chosen = candidate.lane === decision.chosen?.lane;
    const price = candidate.prices.reduce((sum, entry) => sum + entry.price, 0);
    return {
      candidate,
      index,
      chosen,
      price,
      full: `${String(index + 1).padStart(2)}  ${truncatePlain(candidate.label, 39).padEnd(39)} ${candidate.tier.padEnd(4)} ${fixed(candidate.effectiveQuality).padStart(5)} ${fixed(candidate.health, 2).padStart(5)} ${fixed(candidate.speedPenalty, 1).padStart(6)} ${fixed(price, 1).padStart(6)} ${fixed(candidate.switchCost, 1).padStart(7)} ${fixed(candidate.value).padStart(8)}${chosen ? ' ◀ chosen' : ''}`,
    };
  });
  const header =
    '#   lane                                    tier  Qeff     H  speed  price  switch       V';
  const single =
    rows.every((row) => visibleWidth(row.full) <= width) && visibleWidth(header) <= width;
  if (single) {
    raw([header]);
    for (const row of rows) raw([row.full]);
  } else {
    raw(wrapPlain('#  lane · tier · Qeff · H · speed · price · switch · V', width));
    for (const row of rows) {
      const prefix = `${String(row.index + 1).padStart(2)}  `;
      const suffix = row.chosen ? ' ◀ chosen' : '';
      const room = Math.max(4, width - prefix.length - suffix.length);
      raw([`${prefix}${truncatePlain(row.candidate.label, room)}${suffix}`]);
      raw(
        indentWrap(
          '    ',
          `tier ${row.candidate.tier} · Qeff ${fixed(row.candidate.effectiveQuality)} · H ${fixed(row.candidate.health, 2)} · speed ${fixed(row.candidate.speedPenalty, 1)} · price ${fixed(row.price, 1)} · switch ${fixed(row.candidate.switchCost, 1)} · V ${fixed(row.candidate.value)}`,
          width,
        ),
      );
    }
  }
  if (eligible.length === 0) add('warn', `no lane can do ${role} now`);
  const rejected = decision.candidates.filter((candidate) => candidate.rejected !== null);
  if (rejected.length > 0) {
    raw(['', 'ruled out:']);
    for (const candidate of rejected) {
      const full = `· ${truncatePlain(candidate.label, 40).padEnd(40)} ${candidate.rejected ?? ''}`;
      if (visibleWidth(full) <= width) {
        raw([full]);
        continue;
      }
      raw(wrapPlain(`· ${candidate.label}`, width));
      raw(indentWrap('  ', candidate.rejected ?? '', width));
    }
  }
  const chosen = decision.chosen;
  if (chosen !== null && chosen.prices.length > 0) {
    raw(['', 'buckets for the chosen lane:']);
    for (const price of chosen.prices) {
      const line = `${price.bucket.padEnd(22)} left ${price.remaining === null ? 'cap' : fixed(price.remaining, 0)} · resets ${until(now, price.resetAt)} · price ${fixed(price.price)}`;
      raw(visibleWidth(line) <= width ? [line] : indentWrap('  ', line.trim(), width));
    }
  }
  raw(['']);
  return entries;
};

export const modelsReport = (
  context: Context,
  argument: string,
  width = DEFAULT_WIDTH,
): Entry[] => {
  const { entries, add, raw } = report();
  if (argument !== '') {
    const model = context.catalog.models.models.find((entry) => entry.id === argument);
    const score = context.catalog.scores.find((entry) => entry.id === argument);
    if (model === undefined || score === undefined) {
      add('error', `no model ${argument}. Use /models to list ids.`);
      add('dim', '');
      return entries;
    }
    add('heading', `${model.name} · ${model.id}`);
    pushWrapped(
      raw,
      `score ${fixed(score.score)} × gate ${fixed(score.gate, 2)} = routable ${fixed(score.routable)} · ${score.measuredBlocks}/${score.blocks.length} blocks · ${score.confidence} confidence`,
      width,
    );
    pushWrapped(
      raw,
      `tier ${model.tier ?? 'low'} · family ${model.family} · context ${model.contextTokens === null ? 'unknown' : `${Math.round(model.contextTokens / 1000)}K`} · best role ${model.bestRole}`,
      width,
    );
    raw(['']);
    for (const block of score.blocks) {
      pushWrapped(
        raw,
        `${block.id} ${block.label} ${fixed(block.value)} × ${fixed(block.weight * 100, 0)}% = ${fixed(block.value * block.weight)}${block.imputed ? ' (prior)' : ''}`,
        width,
      );
      for (const part of block.parts) {
        const label = METRIC_LABELS[part.metric];
        const rawValue = part.raw === null ? 'missing' : String(part.raw);
        const normalized = part.normalized === null ? '' : ` → ${fixed(part.normalized)}`;
        pushWrapped(raw, `   ${label.padEnd(31)} ${rawValue.padStart(9)}${normalized}`, width);
      }
    }
    if (model.notes !== '') {
      raw(['']);
      raw(wrapPlain(model.notes, width));
    }
    raw(['']);
    return entries;
  }
  const ranked = context.catalog.scores.toSorted((one, other) => other.routable - one.routable);
  const nameOf = (id: string): string =>
    context.catalog.models.models.find((model) => model.id === id)?.name ?? id;
  add('heading', `scoring · ${ranked.length} models`);
  const header =
    '#   model                         id                         score   gate  routable  conf';
  const rows = ranked.map((score, index) => ({
    score,
    index,
    full: `${String(index + 1).padStart(2)}  ${truncatePlain(nameOf(score.id), 28).padEnd(28)} ${score.id.padEnd(26)} ${fixed(score.score).padStart(6)}  ${fixed(score.gate, 2)}  ${fixed(score.routable).padStart(8)}  ${score.confidence}`,
  }));
  const single =
    rows.every((row) => visibleWidth(row.full) <= width) && visibleWidth(header) <= width;
  if (single) {
    raw([header]);
    for (const row of rows) raw([row.full]);
  } else {
    raw(wrapPlain('#  model · id · score · gate · routable · confidence', width));
    for (const row of rows) {
      raw(
        wrapPlain(
          `${String(row.index + 1).padStart(2)}  ${nameOf(row.score.id)}  (${row.score.id})`,
          width,
        ),
      );
      raw(
        indentWrap(
          '    ',
          `score ${fixed(row.score.score)} · gate ${fixed(row.score.gate, 2)} · routable ${fixed(row.score.routable)} · ${row.score.confidence}`,
          width,
        ),
      );
    }
  }
  raw(['']);
  raw(
    wrapPlain(
      'Use /scoring <id> for the block breakdown. Add models with: freecode models add --id ...',
      width,
    ),
  );
  raw(['']);
  return entries;
};

export const lanesReport = (context: Context, width = DEFAULT_WIDTH): Entry[] => {
  const { entries, add, raw } = report();
  const readiness = context.readiness();
  add('heading', 'lanes');
  for (const lane of context.catalog.lanes.lanes) {
    const state = readiness[lane.id] ?? { ready: false, why: 'unknown' };
    const full = `${state.ready ? '●' : '○'} ${lane.id.padEnd(20)} ${truncatePlain(lane.label, 38).padEnd(38)} ${lane.model.padEnd(24)} ${lane.driver.kind.padEnd(8)} ${lane.roles.join(',')}${state.ready ? '' : ` · ${state.why}`}`;
    if (visibleWidth(full) <= width) {
      raw([full]);
      continue;
    }
    raw([
      `${state.ready ? '●' : '○'} ${lane.id.padEnd(20)} ${truncatePlain(lane.label, Math.max(10, width - 24))}`,
    ]);
    raw(indentWrap('  ', `${lane.model} · ${lane.driver.kind} · ${lane.roles.join(',')}`, width));
    if (!state.ready) raw(indentWrap('  not ready: ', state.why, width));
  }
  raw(['']);
  return entries;
};

export const CONTEXT_NOTE =
  '\n\nConversation context from earlier in this terminal session (background only; the current request is above):\n\n';

export const userText = (task: string): string => task.split(CONTEXT_NOTE)[0] ?? task;

export const taskTitle = (task: string): string => cleanLine(userText(task).split('\n')[0] ?? '');

const sessionList = (context: Context, limit: number, footer: string): Entry[] => {
  const { entries, add, raw } = report();
  const sessions = context.store.sessions(limit);
  add('heading', 'sessions');
  if (sessions.length === 0) raw(['no sessions yet']);
  raw(
    sessions.map(
      (session) =>
        `${sessionStamp(session.startedAt)}  ${session.status.padEnd(8)} ${truncatePlain(taskTitle(session.task), 78)}`,
    ),
  );
  raw(['', footer, '']);
  return entries;
};

export const historyReport = (context: Context, argument: string): Entry[] => {
  if (argument === '') {
    return sessionList(context, 10, 'Press ctrl+r or use /resume to pick a session.');
  }
  const { entries, add, raw } = report();
  const journal = context.store.journal(argument);
  if (journal.length === 0) {
    add('error', 'session not found');
    add('dim', '');
    return entries;
  }
  add('heading', 'journal');
  for (const entry of journal) {
    const time = new Date(entry.at).toISOString().slice(11, 19);
    raw([
      `${time} ${entry.kind.padEnd(8)} ${entry.lane === null ? '' : `${entry.lane} `}${truncatePlain(cleanLine(entry.data), 110)}`,
    ]);
  }
  raw(['']);
  return entries;
};

export const sessionsReport = (context: Context): Entry[] =>
  sessionList(context, 15, 'Press ctrl+r or use /resume to pick a session.');

export type Turn = { readonly role: 'user' | 'assistant'; readonly text: string };

export type Replay = { readonly entries: Entry[]; readonly conversation: Turn[] };

export const replaySession = (context: Context, id: string): Replay | null => {
  const row = context.store.sessions(10_000).find((session) => session.id === id);
  const journal = context.store.journal(id);
  if (row === undefined || journal.length === 0) return null;
  const { entries, add } = report();
  add('heading', `${row.status} · ${sessionStamp(row.startedAt)}`);
  add('dim', '');
  let userTask = '';
  let laneText = '';
  let allText = '';
  let lastTextLane: string | null = null;
  let lastTextIndex: number | null = null;
  for (const entry of journal) {
    switch (entry.kind) {
      case 'task':
        if (entry.lane === null) {
          userTask = userText(entry.data);
          add('user', userTask);
        }
        break;
      case 'route':
        add('notice', `⇄ ${entry.data.replace(/^[a-z]+:\s*/u, '')}`);
        lastTextLane = null;
        lastTextIndex = null;
        break;
      case 'text': {
        laneText += entry.data;
        allText += entry.data;
        const existing = lastTextIndex === null ? undefined : entries[lastTextIndex];
        if (
          lastTextIndex !== null &&
          lastTextLane === entry.lane &&
          existing?.kind === 'assistant'
        ) {
          entries[lastTextIndex] = { kind: 'assistant', text: `${existing.text}${entry.data}` };
        } else {
          lastTextLane = entry.lane;
          lastTextIndex = entries.length;
          add('assistant', entry.data.replace(/^\n+/u, ''));
        }
        break;
      }
      case 'tool':
        add('tool', truncatePlain(cleanLine(entry.data), 120));
        lastTextIndex = null;
        break;
      case 'failure':
        add('warn', truncatePlain(cleanLine(entry.data), 160));
        lastTextIndex = null;
        break;
      case 'handoff':
        add('notice', `↪ ${truncatePlain(cleanLine(entry.data), 160)}`);
        lastTextIndex = null;
        break;
      case 'done':
        add('dim', truncatePlain(cleanLine(entry.data), 160));
        break;
      case 'usage':
        break;
    }
  }
  const assistantText = (laneText.trim() || allText.trim()).slice(-4000);
  const conversation: Turn[] = [];
  if (userTask !== '') conversation.push({ role: 'user', text: userTask });
  if (assistantText !== '') conversation.push({ role: 'assistant', text: assistantText });
  add('dim', '');
  add('success', 'Loaded. New messages continue with this session context.');
  add('dim', '');
  return { entries, conversation };
};
