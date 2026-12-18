import { randomBytes } from 'node:crypto';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve as resolvePath } from 'node:path';
import type { DriverEvent } from '../../drivers/types.ts';
import { runTurn } from '../../drivers/run.ts';
import { policyFrom } from '../../engine/policy.ts';
import { route, type Policy } from '../../engine/route.ts';
import { gitSnapshot } from '../../handoff/git.ts';
import { handoffNote } from '../../handoff/note.ts';
import { apiCost, priceOf } from '../../catalog/prices.ts';
import { createSession, type SessionEvent, type SessionResult } from '../../session/run.ts';
import { writeSettings } from '../../state/catalog.ts';
import { writeClipboard } from '../clipboard.ts';
import type { Context } from '../context.ts';
import { listFiles } from '../files.ts';
import { gitBranch } from '../git-branch.ts';
import { COPY_KEY, copyOutcome } from '../tui/copy.ts';
import { expandHomePath, relativeTime, savedLabel, shortenPath } from '../tui/format.ts';
import {
  atPathTokenStart,
  backspace,
  clearLine,
  deleteForward,
  emptyEdit,
  insertText,
  killWordBackward,
  moveHome,
  moveLeft,
  moveRight,
  setBuffer,
  type Edit,
} from '../tui/input.ts';
import { createKeyParser, type KeyEvent, type KeyName } from '../tui/keys.ts';
import {
  erasePicker,
  movePicker,
  openPicker,
  pickerView,
  selected,
  typePicker,
  type Picker,
} from '../tui/picker.ts';
import {
  applyEndKey,
  clearTurnHint,
  emptyHistory,
  filePickerCancel,
  filePickerChoice,
  promptHistory,
  rememberHistory,
  resetHistory,
  type HistoryState,
} from '../tui/prompt.ts';
import { readyProviders } from '../tui/providers.ts';
import {
  renderScreen,
  screenTranscriptLayout,
  transcriptWidth,
  type Entry,
  type EntryKind,
  type Mode,
  type RecentSession,
  type RenderedScreen,
  type ThinkingMode,
} from '../tui/render.ts';
import { selectionText, type Point, type Selection } from '../tui/selection.ts';
import { SPINNER, SPINNER_INTERVAL } from '../tui/spinner.ts';
import { truncatePlain } from '../tui/text.ts';
import { cursorColor, detectDepth, makeTheme } from '../tui/theme.ts';
import { VERSION } from '../version.ts';
import {
  cleanLine,
  COMMANDS,
  CONTEXT_NOTE,
  doctorReport,
  helpReport,
  historyReport,
  lanesReport,
  modelsReport,
  replaySession,
  routeReport,
  sessionsReport,
  setupReport,
  statusReport,
  taskTitle,
  tiersReport,
  type Turn,
} from './tui-reports.ts';

export type TuiOptions = { readonly mode: Mode };

const ALT_SCREEN_ON = '\x1b[?1049h';
const ALT_SCREEN_OFF = '\x1b[?1049l';
const BRACKETED_PASTE_ON = '\x1b[?2004h';
const BRACKETED_PASTE_OFF = '\x1b[?2004l';
const SYNC_START = '\x1b[?2026h';
const SYNC_END = '\x1b[?2026l';
const CURSOR_SHOW = '\x1b[?25h';
const CURSOR_HIDE = '\x1b[?25l';
const CURSOR_BLOCK = '\x1b[2 q';
const CURSOR_DEFAULT = '\x1b[0 q';
const CURSOR_COLOR_RESET = '\x1b]112\x07';
const MOUSE_ON = '\x1b[?1000h\x1b[?1002h\x1b[?1006h';
const MOUSE_OFF = '\x1b[?1006l\x1b[?1002l\x1b[?1000l';
const CLEAR = '\x1b[2J';
const AUTO_ROUTE = 'Auto route';
const RUNNING_HINT = 'a turn is running · esc to stop';

export const exitSignals = (
  platform: NodeJS.Platform = process.platform,
): readonly NodeJS.Signals[] =>
  platform === 'win32'
    ? ['SIGTERM', 'SIGHUP', 'SIGINT', 'SIGBREAK']
    : ['SIGTERM', 'SIGHUP', 'SIGINT'];

const newId = (): string => `tui-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;

const sleepUnless = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const finish = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
  });

const tokenLine = (input: number, cached: number, output: number): string =>
  `${(input + cached).toLocaleString('en-US')} in / ${output.toLocaleString('en-US')} out`;

const write = (text: string): void => {
  process.stdout.write(text);
};

export const runTui = async (context: Context, options: TuiOptions): Promise<number> => {
  const lanes = context.catalog.lanes.lanes;
  const depth = detectDepth(context.env);
  const themes = { fullscreen: makeTheme(depth, true), tty: makeTheme(depth, false) };
  const home = context.env.HOME ?? context.env.USERPROFILE ?? homedir();
  const parser = createKeyParser();
  let mode = options.mode;
  let settings = context.settings;
  let policy = context.policy;
  let routeLane: string | null = null;
  let cwd = process.cwd();
  let branch = gitBranch(cwd);
  let entries: Entry[] = [];
  let conversation: Turn[] = [];
  let recent: RecentSession[] = [];
  let providers: string[] = [];
  let pick: string | null = null;
  let picker: Picker | null = null;
  let fileAnchor: Edit | null = null;
  let tokens = 0;
  let saved = 0;
  let scrollOffset = 0;
  let edit: Edit = emptyEdit;
  let running = false;
  let stopping = false;
  let controller: AbortController | null = null;
  let activeLane = '';
  let runStartedAt = 0;
  let spinnerIndex = 0;
  let spinnerTimer: NodeJS.Timeout | null = null;
  let renderTimer: NodeJS.Timeout | null = null;
  let hintTimer: NodeJS.Timeout | null = null;
  let hint: string | null = null;
  let closed = false;
  let terminalActive = false;
  let activeTask: Promise<unknown> | null = null;
  let assistantIndex: number | null = null;
  let thoughtIndex: number | null = null;
  let turnText = '';
  let thinking: ThinkingMode = 'summary';
  let expandedActivities: number[] = [];
  let clickTargets: readonly { readonly row: number; readonly group: number }[] = [];
  let selection: Selection | null = null;
  let selectionVisible = false;
  let pressPoint: Point | null = null;
  let lastScreen: RenderedScreen | null = null;
  let lastLineCount = 0;
  let lastWidth = 0;
  let lastMode = mode;
  let viewport = 0;
  let historyState: HistoryState = emptyHistory;

  const laneOf = (id: string) => lanes.find((lane) => lane.id === id);
  const laneLabel = (id: string): string => laneOf(id)?.label ?? id;

  const activePolicy = (): Policy =>
    routeLane === null ? policy : { ...policy, pinnedLane: routeLane };

  const routeName = (): string => {
    if (routeLane !== null) return laneLabel(routeLane);
    if (policy.pinnedLane !== null) return `Pinned · ${laneLabel(policy.pinnedLane)}`;
    return AUTO_ROUTE;
  };

  const append = (kind: EntryKind, text: string, lane?: string): void => {
    entries.push(lane === undefined ? { kind, text } : { kind, text, lane });
  };

  const appendAll = (more: readonly Entry[]): void => {
    entries.push(...more);
  };

  const refreshRecent = (): void => {
    const now = context.now();
    recent = context.store.sessions(3).map((session) => ({
      title: taskTitle(session.task),
      when: relativeTime(now, session.startedAt),
    }));
  };

  const refreshStatus = (): void => {
    const readiness = context.readiness();
    providers = readyProviders(lanes, (id) => readiness[id]?.ready === true);
    const now = context.now();
    const decision = route(activePolicy(), context.world(now), {
      role: 'execute',
      now,
      currentLane: null,
      midTask: false,
      avoidFamily: null,
    });
    pick = decision.chosen?.label ?? null;
  };

  const render = (): void => {
    if (closed) return;
    const width = process.stdout.columns ?? 100;
    const height = process.stdout.rows ?? 30;
    const sameLayout = width === lastWidth && mode === lastMode;
    let anchorEntry: number | null = null;
    if (!sameLayout && scrollOffset > 0 && lastWidth > 0 && viewport > 0) {
      const oldLayout = screenTranscriptLayout(
        entries,
        transcriptWidth(lastMode, lastWidth),
        lastMode,
        pick,
        thinking,
        expandedActivities,
      );
      const top = Math.max(
        0,
        Math.min(oldLayout.lines.length - 1, oldLayout.lines.length - scrollOffset - viewport),
      );
      anchorEntry = oldLayout.origins[top] ?? null;
    }
    const lineCount = screenTranscriptLayout(
      entries,
      transcriptWidth(mode, width),
      mode,
      pick,
      thinking,
      expandedActivities,
    ).lines.length;
    if (scrollOffset > 0 && sameLayout && lineCount > lastLineCount) {
      scrollOffset += lineCount - lastLineCount;
    }
    lastLineCount = lineCount;
    lastWidth = width;
    lastMode = mode;
    const screen = renderScreen({
      width,
      height,
      mode,
      theme: themes[mode],
      version: VERSION,
      cwd: shortenPath(cwd, home),
      branch,
      providers,
      tokens,
      cost: savedLabel(saved),
      route: routeName(),
      pick,
      entries,
      recent,
      input: { buffer: edit.buffer, cursor: edit.cursor },
      scrollOffset,
      anchorEntry,
      activity: running
        ? {
            spinner: SPINNER[spinnerIndex % SPINNER.length] ?? '⠋',
            label: activeLane === '' ? 'routing' : activeLane,
            seconds: Math.max(0, Math.floor((Date.now() - runStartedAt) / 1000)),
            stopping,
          }
        : null,
      hint,
      picker: picker === null ? null : pickerView(picker),
      thinking,
      expandedActivities,
      selection: selectionVisible ? selection : null,
    });
    clickTargets = screen.clickTargets;
    lastScreen = screen;
    scrollOffset = screen.scrollOffset;
    viewport = screen.viewport;
    write(
      `${SYNC_START}${CURSOR_HIDE}\x1b[H${screen.rows.join('\r\n')}${SYNC_END}${CURSOR_SHOW}\x1b[${screen.cursor.row + 1};${screen.cursor.col + 1}H`,
    );
  };

  const scheduleRender = (): void => {
    if (closed || renderTimer !== null) return;
    renderTimer = setTimeout(() => {
      renderTimer = null;
      render();
    }, 16);
  };

  const flashHint = (text: string): void => {
    hint = text;
    if (hintTimer !== null) clearTimeout(hintTimer);
    hintTimer = setTimeout(() => {
      hintTimer = null;
      hint = null;
      scheduleRender();
    }, 1800);
    scheduleRender();
  };

  const clearSelection = (): void => {
    selection = null;
    selectionVisible = false;
    pressPoint = null;
  };

  const clearRunningHint = (): void => {
    const next = clearTurnHint(hint, RUNNING_HINT);
    if (next === hint) return;
    hint = next;
    if (hintTimer !== null) {
      clearTimeout(hintTimer);
      hintTimer = null;
    }
  };

  const stopSpinner = (): void => {
    if (spinnerTimer !== null) clearInterval(spinnerTimer);
    spinnerTimer = null;
  };

  const startSpinner = (): void => {
    stopSpinner();
    runStartedAt = Date.now();
    spinnerIndex = 0;
    spinnerTimer = setInterval(() => {
      spinnerIndex = (spinnerIndex + 1) % SPINNER.length;
      scheduleRender();
    }, SPINNER_INTERVAL);
  };

  let resolveExit: (() => void) | null = null;
  const exitPromise = new Promise<void>((resolve) => {
    resolveExit = resolve;
  });

  const cleanup = (): void => {
    if (closed) return;
    closed = true;
    process.off('exit', cleanup);
    stopSpinner();
    if (renderTimer !== null) clearTimeout(renderTimer);
    if (hintTimer !== null) clearTimeout(hintTimer);
    if (controller !== null) controller.abort();
    process.stdin.off('data', onData);
    process.stdout.off('resize', onResize);
    if (terminalActive) {
      const colorReset = depth === 'none' ? '' : CURSOR_COLOR_RESET;
      write(
        `${BRACKETED_PASTE_OFF}${MOUSE_OFF}${CURSOR_DEFAULT}${colorReset}${CURSOR_SHOW}\x1b[0m${ALT_SCREEN_OFF}`,
      );
    }
    if (process.stdin.isTTY === true) {
      process.stdin.setRawMode(false);
      process.stdin.pause();
    }
  };

  const requestExit = (): void => {
    cleanup();
    resolveExit?.();
  };

  const onSignal = (): void => {
    requestExit();
  };

  const onResize = (): void => {
    clearSelection();
    write(CLEAR);
    scheduleRender();
  };

  const withContextNote = (task: string): string => {
    if (conversation.length === 0) return task;
    const recentTurns = conversation
      .slice(-8)
      .map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`)
      .join('\n\n');
    const capped = recentTurns.length > 6000 ? recentTurns.slice(-6000) : recentTurns;
    return `${task}${CONTEXT_NOTE}${capped}`;
  };

  const resetStreams = (): void => {
    assistantIndex = null;
    thoughtIndex = null;
  };

  const extend = (
    index: number | null,
    kind: EntryKind,
    chunk: string,
    lane: string,
  ): number | null => {
    const existing = index === null ? undefined : entries[index];
    if (index !== null && existing !== undefined) {
      entries[index] = { kind, text: `${existing.text}${chunk}`, lane: existing.lane ?? lane };
      return index;
    }
    const text = chunk.replace(/^\n+/u, '');
    if (text === '') return null;
    entries.push({ kind, text, lane });
    return entries.length - 1;
  };

  const handleDriver = (lane: string, event: DriverEvent): void => {
    if (event.kind === 'thought') {
      if (thinking === 'hidden' || event.text === '') return;
      assistantIndex = null;
      thoughtIndex = extend(thoughtIndex, 'thought', event.text, lane);
      return;
    }
    if (event.kind === 'text') {
      if (event.text === '') return;
      thoughtIndex = null;
      turnText += event.text;
      assistantIndex = extend(assistantIndex, 'assistant', event.text, lane);
      return;
    }
    if (event.kind === 'tool' && (event.status === 'completed' || event.status === 'failed')) {
      const detail = truncatePlain(cleanLine(event.detail), 120);
      if (event.status === 'failed') {
        append('error', `tool ${event.name} failed: ${detail}`, lane);
      } else {
        append('tool', `${event.name} ${detail}`, lane);
      }
      resetStreams();
    }
  };

  const recordTurn = (event: Extract<SessionEvent, { kind: 'turn' }>): void => {
    const { usage } = event.turn;
    const cost = apiCost(priceOf(laneOf(event.lane)?.model ?? ''), usage);
    tokens += usage.input + usage.cached + usage.output;
    saved += cost;
    append(
      'receipt',
      `turn · ${event.turn.requests} req · ${event.turn.tools} tools · ${tokenLine(usage.input, usage.cached, usage.output)} · ${Math.round(event.turn.durationMs / 1000)}s · ${savedLabel(cost)}`,
      laneLabel(event.lane),
    );
  };

  const handleEvent = (event: SessionEvent): void => {
    if (pressPoint === null) clearSelection();
    switch (event.kind) {
      case 'route': {
        const chosen = event.decision.chosen;
        activeLane = chosen?.label ?? '';
        pick = chosen?.label ?? null;
        break;
      }
      case 'driver':
        handleDriver(laneLabel(event.lane), event.event);
        scheduleRender();
        return;
      case 'failure':
        append(
          'warn',
          `${laneLabel(event.lane)} · ${event.failure.shape}: ${truncatePlain(cleanLine(event.failure.message), 160)}`,
          laneLabel(event.lane),
        );
        append('dim', event.action);
        break;
      case 'handoff':
        append('notice', handoffNote(laneLabel(event.from), laneLabel(event.to), event.failure));
        break;
      case 'turn':
        recordTurn(event);
        break;
    }
    resetStreams();
    scheduleRender();
  };

  const finishTurn = (result: SessionResult, task: string): void => {
    clearSelection();
    if (result.outcome === 'done') {
      append('success', `done on ${laneLabel(result.lane ?? '')}`);
    } else if (result.outcome === 'stopped') {
      append('warn', 'stopped');
    } else {
      const kind = result.outcome === 'exhausted' ? 'warn' : 'error';
      for (const line of result.message.split('\n')) if (line.trim() !== '') append(kind, line);
    }
    if (result.review !== null && result.review !== '') {
      append('heading', 'review');
      append('assistant', result.review);
    }
    append('dim', '');
    const answer = result.text.trim() || turnText.trim();
    conversation.push({ role: 'user', text: task });
    if (answer !== '') conversation.push({ role: 'assistant', text: answer.slice(0, 4000) });
    conversation = conversation.slice(-16);
    branch = gitBranch(cwd);
    refreshStatus();
    refreshRecent();
    resetStreams();
    turnText = '';
    running = false;
    stopping = false;
    controller = null;
    clearRunningHint();
    stopSpinner();
    scheduleRender();
  };

  const trackTask = (task: Promise<void>): void => {
    const tracked = task.then(
      () => {
        activeTask = null;
        return null;
      },
      (error: unknown) => {
        activeTask = null;
        append('error', `turn failed: ${error instanceof Error ? error.message : String(error)}`);
        running = false;
        stopping = false;
        controller = null;
        clearRunningHint();
        stopSpinner();
        scheduleRender();
        return null;
      },
    );
    activeTask = tracked;
  };

  const runTask = async (task: string): Promise<void> => {
    clearSelection();
    running = true;
    stopping = false;
    activeLane = '';
    controller = new AbortController();
    const signal = controller.signal;
    turnText = '';
    resetStreams();
    scrollOffset = 0;
    append('user', task);
    startSpinner();
    scheduleRender();
    const session = createSession(
      {
        store: context.store,
        catalog: context.catalog,
        policy: activePolicy(),
        readiness: (laneId) => context.readiness()[laneId] ?? { ready: false, why: 'unknown lane' },
        clock: context.now,
        sleep: (ms) => sleepUnless(ms, signal),
        runTurn,
        git: gitSnapshot,
        newId,
      },
      {
        task: withContextNote(task),
        cwd,
        plan: false,
        review: false,
        maxHandoffs: 4,
        timeoutMs: 30 * 60_000,
        signal,
        onEvent: handleEvent,
      },
    );
    finishTurn(await session.run(), task);
  };

  const loadSession = (id: string): void => {
    clearSelection();
    const replay = replaySession(context, id);
    if (replay === null) {
      append('error', 'session not found');
      append('dim', 'Press ctrl+r to pick a recent session.');
      append('dim', '');
      return;
    }
    entries = replay.entries;
    conversation = replay.conversation;
    expandedActivities = [];
    resetStreams();
    turnText = '';
    scrollOffset = 0;
    refreshStatus();
  };

  const savePin = (pinned: string | null): void => {
    settings = { ...settings, pinnedLane: pinned };
    writeSettings(context.paths, settings);
    policy = policyFrom(settings);
    routeLane = null;
    refreshStatus();
  };

  const pinLane = (argument: string): void => {
    const lane = laneOf(argument);
    if (lane === undefined) {
      append(
        'error',
        `unknown lane ${argument === '' ? '(missing id)' : argument}. Use /lanes to list ids.`,
      );
      append('dim', '');
      return;
    }
    savePin(lane.id);
    append('success', `pinned ${lane.label} (${lane.id})`);
    append('dim', '');
  };

  const unpinLane = (): void => {
    savePin(null);
    append('success', 'lane pin cleared');
    append('dim', '');
  };

  const changeDir = (argument: string): void => {
    if (argument === '') {
      append('error', 'usage: /cd <dir>');
      append('dim', '');
      return;
    }
    const next = resolvePath(cwd, expandHomePath(argument, home));
    if (!existsSync(next) || !statSync(next).isDirectory()) {
      append('error', `not a directory: ${next}`);
      append('dim', '');
      return;
    }
    cwd = next;
    branch = gitBranch(cwd);
    append('success', `cwd → ${cwd}`);
    append('dim', '');
  };

  const clearTranscript = (): void => {
    clearSelection();
    entries = [];
    conversation = [];
    expandedActivities = [];
    resetStreams();
    turnText = '';
    scrollOffset = 0;
    refreshStatus();
    refreshRecent();
  };

  const toggleThinking = (): void => {
    clearSelection();
    const order: readonly ThinkingMode[] = ['summary', 'hidden', 'expanded'];
    const next = order[(order.indexOf(thinking) + 1) % order.length] ?? 'summary';
    thinking = next;
    expandedActivities = [];
    const label =
      next === 'hidden'
        ? 'reasoning traces hidden'
        : next === 'expanded'
          ? 'reasoning traces shown · expanded'
          : 'reasoning traces shown · grouped';
    append('success', label);
    append('dim', '');
  };

  const openSessions = (): void => {
    const now = context.now();
    const choices = context.store.sessions(50).map((session) => ({
      value: session.id,
      item: {
        label: taskTitle(session.task) || '(untitled session)',
        detail: session.status,
        aside: relativeTime(now, session.startedAt),
      },
    }));
    picker = openPicker('sessions', 'Sessions', 'Search sessions', 'No sessions yet', choices);
  };

  const openCommands = (): void => {
    const choices = COMMANDS.map((command) => ({
      value: command.name,
      item: { label: `${command.name} ${command.args}`.trim(), detail: command.summary, aside: '' },
    }));
    picker = openPicker('commands', 'Commands', 'Type a command', 'No commands', choices);
  };

  const openFiles = (): void => {
    const choices = listFiles(cwd).map((path) => ({
      value: path,
      item: { label: path, detail: '', aside: '' },
    }));
    picker = openPicker('files', 'Files', 'Search files', 'No files in this directory', choices);
  };

  const copyText = (text: string, label: string): void => {
    void writeClipboard(text, { write }).then((result) => {
      if (!closed) {
        flashHint(
          result.ok ? `Copied ${label} to clipboard` : 'Copy failed: no clipboard available',
        );
      }
      return result.ok;
    });
  };

  const runCopy = (argument: string): void => {
    const outcome = copyOutcome(entries, argument);
    if (!outcome.ok) {
      flashHint(outcome.message);
      return;
    }
    copyText(outcome.text, outcome.label);
  };

  const copySelection = (): void => {
    const text = selectionText(lastScreen?.rows ?? [], selection);
    if (text.trim() === '') {
      flashHint('Nothing selected');
      return;
    }
    copyText(text, `${text.length} chars`);
  };

  const pressMouse = (point: Point): void => {
    pressPoint = point;
    selection = { anchor: point, focus: point };
    selectionVisible = false;
  };

  const dragMouse = (point: Point): void => {
    if (pressPoint === null) return;
    selection = { anchor: pressPoint, focus: point };
    selectionVisible = true;
    scheduleRender();
  };

  const releaseMouse = (): void => {
    if (pressPoint !== null) {
      if (selectionVisible) copySelection();
      else toggleActivity(pressPoint.row);
    }
    pressPoint = null;
  };

  const reportColumns = (): number =>
    Math.max(24, transcriptWidth(mode, process.stdout.columns ?? 100) - 2);

  const ACTIONS: Readonly<Record<string, (argument: string) => void>> = {
    '/help': () => appendAll(helpReport()),
    '/status': () => appendAll(statusReport(context, activePolicy(), cwd, reportColumns())),
    '/route': (argument) =>
      appendAll(routeReport(context, activePolicy(), argument, reportColumns())),
    '/models': (argument) => appendAll(modelsReport(context, argument, reportColumns())),
    '/scoring': (argument) => appendAll(modelsReport(context, argument, reportColumns())),
    '/tiers': () => appendAll(tiersReport(context, activePolicy(), reportColumns())),
    '/thinking': toggleThinking,
    '/lanes': () => appendAll(lanesReport(context, reportColumns())),
    '/pin': pinLane,
    '/unpin': unpinLane,
    '/history': (argument) => appendAll(historyReport(context, argument)),
    '/sessions': () => appendAll(sessionsReport(context)),
    '/resume': (argument) => (argument === '' ? openSessions() : loadSession(argument)),
    '/continue': (argument) => (argument === '' ? openSessions() : loadSession(argument)),
    '/cd': changeDir,
    '/clear': clearTranscript,
    '/setup': () => appendAll(setupReport()),
    '/doctor': () => appendAll(doctorReport()),
    '/copy': runCopy,
  };

  const EXITS: ReadonlySet<string> = new Set(['/quit', '/exit', '/q']);

  const runCommand = (text: string): void => {
    const match = /^(\/\S+)(?:\s+([\s\S]*))?$/u.exec(text);
    const command = (match?.[1] ?? '').toLowerCase();
    const argument = (match?.[2] ?? '').trim();
    if (EXITS.has(command)) {
      requestExit();
      return;
    }
    const action = ACTIONS[command];
    if (action === undefined) {
      append('error', `unknown command ${command}. Try /help.`);
      append('dim', '');
    } else {
      action(argument);
    }
    scheduleRender();
  };

  const remember = (text: string): void => {
    historyState = rememberHistory(historyState, text);
  };

  const submitInput = (): void => {
    const text = edit.buffer.trim();
    if (text === '') return;
    if (running) {
      flashHint(RUNNING_HINT);
      return;
    }
    edit = emptyEdit;
    scrollOffset = 0;
    remember(text);
    if (text.startsWith('/') && !text.startsWith('//')) {
      runCommand(text);
      return;
    }
    trackTask(runTask(text.startsWith('//') ? text.slice(1) : text));
  };

  const showHelp = (): void => {
    appendAll(helpReport());
    scrollOffset = 0;
    scheduleRender();
  };

  const toggleMode = (): void => {
    mode = mode === 'fullscreen' ? 'tty' : 'fullscreen';
    write(CLEAR);
    flashHint(mode === 'fullscreen' ? 'Fullscreen mode' : 'TTY mode');
  };

  const cycleRoute = (): void => {
    const readiness = context.readiness();
    const choices = [
      null,
      ...lanes.filter((lane) => readiness[lane.id]?.ready === true).map((lane) => lane.id),
    ];
    const next = choices[(choices.indexOf(routeLane) + 1) % choices.length] ?? null;
    routeLane = next;
    refreshStatus();
    flashHint(next === null ? 'route: auto' : `route: ${laneLabel(next)}`);
  };

  const stopTurn = (): void => {
    if (!running || stopping) return;
    stopping = true;
    clearRunningHint();
    controller?.abort();
    append('warn', 'stopping…');
    scheduleRender();
  };

  const handleEscape = (): void => {
    if (selection !== null || selectionVisible) {
      clearSelection();
      scheduleRender();
      return;
    }
    if (scrollOffset > 0) {
      scrollOffset = 0;
      scheduleRender();
      return;
    }
    if (running) {
      stopTurn();
      return;
    }
    edit = emptyEdit;
    historyState = resetHistory(historyState);
    scheduleRender();
  };

  const handleCtrlC = (): void => {
    if (selectionVisible) {
      copySelection();
      clearSelection();
      scheduleRender();
      return;
    }
    if (running) {
      stopTurn();
      return;
    }
    if (edit.buffer !== '') {
      edit = emptyEdit;
      historyState = resetHistory(historyState);
      flashHint('input cleared');
      return;
    }
    requestExit();
  };

  const navigateHistory = (direction: 'up' | 'down'): void => {
    if (running) return;
    const next = promptHistory(historyState, edit, direction);
    historyState = next.state;
    edit = next.edit;
  };

  const scrollBy = (amount: number): void => {
    clearSelection();
    scrollOffset = Math.max(0, scrollOffset + amount);
  };

  const page = (): number => Math.max(3, viewport - 2);

  const EDIT_KEYS: Readonly<Partial<Record<KeyName, (current: Edit) => Edit>>> = {
    left: moveLeft,
    right: moveRight,
    home: moveHome,
  };

  const changeEdit = (change: (current: Edit) => Edit): void => {
    edit = change(edit);
    historyState = resetHistory(historyState);
  };

  const handleKey = (key: KeyName): void => {
    if (key === 'escape') return handleEscape();
    if (selection !== null) clearSelection();
    if (key === 'f2') return toggleMode();
    if (key === 'f1') return showHelp();
    if (key === 'scrollup') scrollBy(3);
    else if (key === 'scrolldown') scrollBy(-3);
    else if (key === 'pageup') scrollBy(page());
    else if (key === 'pagedown') scrollBy(-page());
    else if (key === 'up' || key === 'down') navigateHistory(key);
    else if (key === 'end') {
      const next = applyEndKey(edit, scrollOffset);
      edit = next.edit;
      scrollOffset = next.scrollOffset;
    } else if (key === 'home' && edit.buffer === '' && entries.length > 0) {
      scrollOffset = Number.MAX_SAFE_INTEGER;
    } else if (key === 'delete') {
      changeEdit(deleteForward);
    } else {
      const change = EDIT_KEYS[key];
      if (change !== undefined) edit = change(edit);
    }
    scheduleRender();
  };

  const typeText = (text: string): void => {
    changeEdit((current) => insertText(current, text));
  };

  const blockedWhileRunning = (): boolean => {
    if (running) flashHint(RUNNING_HINT);
    return running;
  };

  const CONTROL: Readonly<Record<string, () => void>> = {
    '\r': submitInput,
    '\n': () => typeText('\n'),
    '\x7f': () => changeEdit(backspace),
    '\b': () => changeEdit(backspace),
    '\x03': handleCtrlC,
    '\x04': () => {
      if (edit.buffer === '') requestExit();
      else changeEdit(deleteForward);
    },
    '\x01': () => {
      edit = moveHome(edit);
    },
    '\x05': () => {
      edit = applyEndKey(edit, scrollOffset).edit;
    },
    '\x15': () => changeEdit(clearLine),
    '\x17': () => changeEdit(killWordBackward),
    '\x0c': () => write(CLEAR),
    '\t': cycleRoute,
    '\x12': () => {
      if (!blockedWhileRunning()) openSessions();
    },
    '\x0b': () => {
      if (!blockedWhileRunning()) openCommands();
    },
    [COPY_KEY]: () => runCopy(''),
  };

  const handleChar = (char: string): void => {
    const control = CONTROL[char];
    if (control !== undefined) {
      control();
      scheduleRender();
      return;
    }
    if (selection !== null) clearSelection();
    if (char === '?' && edit.buffer === '') showHelp();
    else if (char === '@') {
      if (atPathTokenStart(edit)) {
        fileAnchor = edit;
        openFiles();
      } else {
        typeText('@');
      }
    } else if (char >= ' ') typeText(char);
    scheduleRender();
  };

  const cancelPicker = (current: Picker): void => {
    if (current.kind !== 'files' || fileAnchor === null) return;
    edit = filePickerCancel(fileAnchor, current.query);
    fileAnchor = null;
    historyState = resetHistory(historyState);
  };

  const choose = (current: Picker): void => {
    const option = selected(current);
    picker = null;
    if (current.kind === 'files') {
      const anchor = fileAnchor ?? edit;
      fileAnchor = null;
      if (option === null) {
        edit = filePickerCancel(anchor, current.query);
      } else {
        edit = filePickerChoice(anchor, option.value);
      }
      historyState = resetHistory(historyState);
      return;
    }
    if (option === null) return;
    if (current.kind === 'sessions') return loadSession(option.value);
    const command = COMMANDS.find((entry) => entry.name === option.value);
    if (command?.args.startsWith('<') === true) {
      edit = setBuffer(`${command.name} `);
      return;
    }
    if (option.value === '/resume' || option.value === '/sessions') return openSessions();
    if (blockedWhileRunning()) return;
    remember(option.value);
    runCommand(option.value);
  };

  const pickerChar = (current: Picker, char: string): Picker | null => {
    if (char === '\r') {
      choose(current);
      return picker;
    }
    if (char === '\x7f' || char === '\b') return erasePicker(current);
    if (char === '\t' || char === '\x0e') return movePicker(current, 1);
    if (char === '\x10') return movePicker(current, -1);
    if (char === '\x03' || char === '\x12' || char === '\x0b') return null;
    return char >= ' ' ? typePicker(current, char) : current;
  };

  const pickerKey = (current: Picker, key: KeyName): Picker | null => {
    if (key === 'escape') return null;
    if (key === 'up') return movePicker(current, -1);
    if (key === 'down') return movePicker(current, 1);
    if (key === 'f2') toggleMode();
    return current;
  };

  const pickerEvent = (current: Picker, event: KeyEvent): void => {
    let next: Picker | null;
    if (event.kind === 'char') next = pickerChar(current, event.char);
    else if (event.kind === 'key') next = pickerKey(current, event.name);
    else if (event.kind === 'wheel') next = movePicker(current, event.direction === 'up' ? -1 : 1);
    else if (event.kind === 'paste') next = typePicker(current, event.text.replace(/\s+/gu, ' '));
    else next = current;
    if (next === null) cancelPicker(current);
    picker = next;
    scheduleRender();
  };

  const toggleActivity = (row: number): void => {
    clearSelection();
    const target = clickTargets.find((hit) => hit.row === row);
    if (target === undefined) return;
    if (thinking === 'expanded') {
      thinking = 'summary';
      expandedActivities = [];
    } else {
      const next = new Set(expandedActivities);
      if (next.has(target.group)) next.delete(target.group);
      else next.add(target.group);
      expandedActivities = [...next].toSorted((left, right) => left - right);
    }
    scheduleRender();
  };

  const dispatch = (event: KeyEvent): void => {
    if (picker !== null) return pickerEvent(picker, event);
    if (event.kind === 'key') return handleKey(event.name);
    if (event.kind === 'char') return handleChar(event.char);
    if (event.kind === 'wheel') scrollBy(event.direction === 'up' ? 3 : -3);
    else if (event.kind === 'click') pressMouse({ row: event.row, col: event.col });
    else if (event.kind === 'drag') dragMouse({ row: event.row, col: event.col });
    else if (event.kind === 'release') releaseMouse();
    else typeText(event.text);
    scheduleRender();
  };

  const onData = (chunk: string): void => {
    for (const event of parser.feed(chunk)) {
      if (closed) return;
      dispatch(event);
    }
  };

  refreshStatus();
  refreshRecent();
  const signals = exitSignals();
  process.on('exit', cleanup);
  process.stdin.setRawMode(true);
  terminalActive = true;
  process.stdin.resume();
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', onData);
  process.stdout.on('resize', onResize);
  for (const signal of signals) process.on(signal, onSignal);
  write(
    `${ALT_SCREEN_ON}${CLEAR}${BRACKETED_PASTE_ON}${MOUSE_ON}${CURSOR_BLOCK}${cursorColor(depth)}${CURSOR_HIDE}`,
  );
  render();

  await exitPromise;
  if (activeTask !== null) await activeTask;
  for (const signal of signals) process.off(signal, onSignal);
  return 0;
};
