import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openStore } from '../../src/state/store.ts';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));

const PYTHON_PTY = String.raw`
import base64, fcntl, json, os, pty, re, select, signal, struct, sys, termios, time

cols = int(sys.argv[1])
rows = int(sys.argv[2])
action = sys.argv[3]
cmd = sys.argv[4:]

master, slave = pty.openpty()
fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))
pid = os.fork()
if pid == 0:
    os.close(master)
    os.setsid()
    fcntl.ioctl(slave, termios.TIOCSCTTY, 0)
    os.dup2(slave, 0)
    os.dup2(slave, 1)
    os.dup2(slave, 2)
    if slave > 2:
        os.close(slave)
    os.execvp(cmd[0], cmd)
os.close(slave)
os.set_blocking(master, False)
buf = bytearray()
closed = False

def pump(seconds):
    global closed
    deadline = time.time() + seconds
    while time.time() < deadline:
        ready, _, _ = select.select([master], [], [], 0.03)
        if not ready:
            continue
        try:
            data = os.read(master, 65536)
        except OSError:
            closed = True
            return
        if not data:
            closed = True
            return
        buf.extend(data)

def wait_for(needle, timeout):
    deadline = time.time() + timeout
    while time.time() < deadline:
        pump(0.05)
        if needle in buf:
            return True
        if closed:
            break
    return needle in buf

saw_ready = wait_for(b"freecode", 8.0)
if saw_ready:
    os.write(master, b"hello world\r")
saw_working = wait_for(b"Working", 8.0)
copied = ""
if saw_working:
    pump(0.15)
    if action == "mouse":
        wait_for(b"Started the turn.", 8.0)
        os.write(master, b"\x1b[<0;1;2M\x1b[<32;50;15M\x1b[<32;99;28M\x1b[<0;99;28m")
        pump(0.8)
        match = re.search(rb"\x1b\]52;c;([A-Za-z0-9+/=]+)\x1b\\", bytes(buf))
        if match:
            copied = base64.b64decode(match.group(1)).decode("utf-8", "replace")
        os.write(master, b"\x04")
    elif action == "ctrl-d":
        os.write(master, b"\x04")
    elif action == "sigterm":
        os.kill(pid, signal.SIGTERM)
    elif action == "sighup":
        os.kill(pid, signal.SIGHUP)
    elif action == "sigint":
        os.kill(pid, signal.SIGINT)

status = None
timed_out = False
deadline = time.time() + 10.0
while time.time() < deadline:
    pump(0.05)
    result = os.waitpid(pid, os.WNOHANG)
    if result[0] == pid:
        status = result[1]
        break
if status is None:
    timed_out = True
    try:
        os.kill(pid, signal.SIGKILL)
    except OSError:
        pass
    try:
        status = os.waitpid(pid, 0)[1]
    except OSError:
        status = 0
pump(0.2)
code = None
term_signal = None
if os.WIFEXITED(status):
    code = os.WEXITSTATUS(status)
if os.WIFSIGNALED(status):
    term_signal = os.WTERMSIG(status)
payload = {
    "sawReady": saw_ready,
    "sawWorking": saw_working,
    "copied": copied,
    "code": code,
    "signal": term_signal,
    "timedOut": timed_out,
    "output": base64.b64encode(bytes(buf)).decode("ascii"),
}
sys.stdout.write(json.dumps(payload))
`;

const FAKE_OPENCODE = `#!/usr/bin/env node
const fs = require('node:fs');
const pidFile = process.env.FAKE_PID_FILE;
if (pidFile) fs.writeFileSync(pidFile, String(process.pid));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
process.on('SIGTERM', () => {
  void sleep(150).then(() => process.exit(0));
});
(async () => {
  process.stdout.write(JSON.stringify({ type: 'text', sessionID: 'ses_exit', part: { type: 'text', text: 'Started the turn.' } }) + '\\n');
  await sleep(30000);
})();
`;

const CREDENTIALS =
  'OpenCode Console  Default  stored\nNVIDIA NIM  NVIDIA NIM  stored\nOpenRouter  OpenRouter  stored\nGoogle  Google  stored\nGroq  Groq  stored\n';

type PtyResult = {
  readonly sawReady: boolean;
  readonly sawWorking: boolean;
  readonly copied: string;
  readonly code: number | null;
  readonly signal: number | null;
  readonly timedOut: boolean;
  readonly output: string;
};

type Scenario = {
  readonly result: PtyResult;
  readonly output: string;
  readonly statuses: readonly string[];
  readonly childAlive: boolean;
};

const childAlive = (pidFile: string): boolean => {
  if (!existsSync(pidFile)) return false;
  const pid = Number(readFileSync(pidFile, 'utf8').trim());
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const runScenario = (action: string): Scenario => {
  const root = mkdtempSync(join(tmpdir(), 'freecode-tui-exit-'));
  try {
    const bin = join(root, 'bin');
    mkdirSync(bin, { recursive: true });
    const opencode = join(bin, 'opencode');
    writeFileSync(opencode, FAKE_OPENCODE);
    chmodSync(opencode, 0o755);
    const agy = join(bin, 'agy');
    writeFileSync(agy, '#!/bin/sh\nexit 0\n');
    chmodSync(agy, 0o755);
    const data = join(root, 'data');
    mkdirSync(join(data, 'freecode'), { recursive: true });
    writeFileSync(join(data, 'freecode', 'opencode-credentials.txt'), CREDENTIALS);
    const pidFile = join(root, 'child.pid');
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: root,
      XDG_CONFIG_HOME: join(root, 'config'),
      XDG_DATA_HOME: data,
      FAKE_PID_FILE: pidFile,
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
      LANG: 'C.UTF-8',
      LC_ALL: 'C.UTF-8',
      PATH: [bin, dirname(process.execPath), '/usr/bin', '/bin'].join(':'),
    };
    delete env.NO_COLOR;
    delete env.TERM_PROGRAM;
    delete env.FREECODE_NOW;
    const spawned = spawnSync(
      'python3',
      [
        '-c',
        PYTHON_PTY,
        '100',
        '30',
        action,
        process.execPath,
        '--disable-warning=ExperimentalWarning',
        join(ROOT, 'src/cli/main.ts'),
        'tui',
      ],
      { env, encoding: 'utf8', timeout: 25_000, maxBuffer: 20 * 1024 * 1024 },
    );
    assert.equal(spawned.status, 0, spawned.stderr || spawned.error?.message || 'python failed');
    const parsed = JSON.parse(spawned.stdout) as {
      sawReady: boolean;
      sawWorking: boolean;
      copied: string;
      code: number | null;
      signal: number | null;
      timedOut: boolean;
      output: string;
    };
    const output = Buffer.from(parsed.output, 'base64').toString('utf8');
    const dbPath = join(data, 'freecode', 'freecode.db');
    const statuses: string[] = [];
    if (existsSync(dbPath)) {
      const opened = openStore(dbPath);
      assert.ok(opened.ok);
      statuses.push(...opened.value.sessions(10).map((session) => session.status));
      opened.value.close();
    }
    return {
      result: {
        sawReady: parsed.sawReady,
        sawWorking: parsed.sawWorking,
        copied: parsed.copied,
        code: parsed.code,
        signal: parsed.signal,
        timedOut: parsed.timedOut,
        output,
      },
      output,
      statuses,
      childAlive: childAlive(pidFile),
    };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

const assertCleanExit = (scenario: Scenario): void => {
  assert.equal(scenario.result.sawReady, true);
  assert.equal(scenario.result.sawWorking, true);
  assert.equal(scenario.result.timedOut, false);
  assert.equal(scenario.result.code, 0);
  assert.equal(scenario.result.signal, null);
  assert.ok(scenario.output.includes('\x1b[?2004l'));
  assert.ok(scenario.output.includes('\x1b[?1006l\x1b[?1002l\x1b[?1000l'));
  assert.ok(scenario.output.includes('\x1b[?25h'));
  assert.ok(scenario.output.includes('\x1b[?1049l'));
  assert.equal(scenario.output.includes('database is not open'), false);
  assert.equal(scenario.output.includes('ERR_INVALID_STATE'), false);
  assert.equal(scenario.output.includes('$bunfs'), false);
  assert.equal(scenario.childAlive, false);
  assert.ok(scenario.statuses.includes('stopped'), scenario.statuses.join(','));
};

const PTY_SKIP =
  process.platform === 'win32'
    ? 'requires a POSIX pty, Python pty/termios modules, and POSIX signals'
    : false;

test(
  'Ctrl+D during a running turn waits for the turn and exits cleanly',
  { skip: PTY_SKIP },
  () => {
    assertCleanExit(runScenario('ctrl-d'));
  },
);

test('dragging over the terminal copies the selected text', { skip: PTY_SKIP }, () => {
  const scenario = runScenario('mouse');
  assertCleanExit(scenario);
  assert.match(scenario.result.copied, /Started the turn\./u);
  assert.match(scenario.result.copied, /hello world/u);
});

for (const signal of ['sigterm', 'sighup', 'sigint'] as const) {
  test(
    `SIG${signal.slice(3).toUpperCase()} during a running turn cleans up and exits cleanly`,
    { skip: PTY_SKIP },
    () => {
      assertCleanExit(runScenario(signal));
    },
  );
}
