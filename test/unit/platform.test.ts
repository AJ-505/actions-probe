import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { exitSignals } from '../../src/cli/commands/tui-impl.ts';
import {
  resolveCommand,
  refreshCredentialsLater,
  refreshLaunch,
  type RefreshLaunch,
  type RefreshSpawn,
} from '../../src/setup/readiness.ts';
import {
  ensureShellAliases,
  applyShellBlock,
  POWERSHELL_BLOCK,
  SHELL_BEGIN,
  SHELL_END,
  SHELL_BLOCK,
  shellRcPaths,
} from '../../src/setup/shell.ts';
import { opencodeConfigPath } from '../../src/setup/opencode-config.ts';
import { resolvePaths } from '../../src/state/paths.ts';

const root = mkdtempSync(join(tmpdir(), 'freecode-platform-'));
after(() => rmSync(root, { recursive: true, force: true }));

test('shell profiles use PowerShell on Windows and preserve existing text', () => {
  const home = join(root, 'windows-shell');
  const profiles = [
    join(home, 'Documents', 'PowerShell', 'Microsoft.PowerShell_profile.ps1'),
    join(home, 'Documents', 'WindowsPowerShell', 'Microsoft.PowerShell_profile.ps1'),
  ];
  assert.deepEqual(shellRcPaths({ USERPROFILE: home }, 'win32'), profiles);
  assert.deepEqual(shellRcPaths({ HOME: home }, 'win32'), profiles);
  mkdirSync(join(home, 'Documents', 'PowerShell'), { recursive: true });
  writeFileSync(profiles[0] ?? '', 'Set-Alias ll Get-ChildItem');
  const first = ensureShellAliases({ USERPROFILE: home }, 'win32');
  assert.ok(first.ok);
  if (!first.ok) return;
  assert.equal(first.value.length, 2);
  assert.ok(first.value.every((entry) => entry.changed));
  const content = readFileSync(profiles[0] ?? '', 'utf8');
  assert.match(content, /^Set-Alias ll Get-ChildItem\n# >>> freecode >>>/u);
  assert.ok(content.includes(POWERSHELL_BLOCK));
  assert.ok(content.includes('$env:Path = "$HOME/.local/bin;$HOME/.opencode/bin;$env:Path"'));
  assert.ok(content.includes('Set-Alias fcode freecode'));
  assert.equal(content.includes('alias fcode='), false);
  assert.equal(readFileSync(`${profiles[0]}.bak-freecode`, 'utf8'), 'Set-Alias ll Get-ChildItem');
  const second = ensureShellAliases({ USERPROFILE: home }, 'win32');
  assert.ok(second.ok);
  if (!second.ok) return;
  assert.ok(second.value.every((entry) => !entry.changed));
  assert.equal(readFileSync(profiles[0] ?? '', 'utf8'), content);
});

test('shell profiles stay bash and zsh on macOS and Linux and rewrite old blocks', () => {
  const home = join(root, 'posix-shell');
  const expected = [join(home, '.bashrc'), join(home, '.zshrc')];
  assert.deepEqual(shellRcPaths({ HOME: home }, 'darwin'), expected);
  assert.deepEqual(shellRcPaths({ HOME: home }, 'linux'), expected);
  const old = `line one\n${SHELL_BEGIN}\nalias old='old'\n${SHELL_END}\nline two\n`;
  const posix = applyShellBlock(old, 'linux');
  assert.equal(posix.changed, true);
  assert.ok(posix.text.includes(SHELL_BLOCK));
  assert.equal(posix.text.includes("alias old='old'"), false);
  assert.equal(posix.text.includes(POWERSHELL_BLOCK), false);
  const windows = applyShellBlock(old, 'win32');
  assert.equal(windows.changed, true);
  assert.ok(windows.text.includes(POWERSHELL_BLOCK));
  assert.match(windows.text, /^line one\n/u);
  assert.match(windows.text, /line two\n$/u);
});

test('resolvePaths uses native directories per platform', () => {
  const linuxHome = join(root, 'linux-home');
  const linux = resolvePaths({ HOME: linuxHome }, 'linux');
  assert.equal(linux.config, join(linuxHome, '.config', 'freecode'));
  assert.equal(linux.data, join(linuxHome, '.local', 'share', 'freecode'));
  assert.equal(linux.database, join(linux.data, 'freecode.db'));
  assert.equal(linux.settings, join(linux.config, 'settings.json'));

  const macHome = join(root, 'mac-home');
  const mac = resolvePaths({ HOME: macHome }, 'darwin');
  const macApp = join(macHome, 'Library', 'Application Support', 'freecode');
  assert.equal(mac.config, macApp);
  assert.equal(mac.data, macApp);
  assert.equal(mac.database, join(macApp, 'freecode.db'));
  assert.equal(mac.credentials, join(macApp, 'opencode-credentials.txt'));
  assert.equal(mac.logs, join(macApp, 'logs'));

  const winHome = join(root, 'win-home');
  const winEnv = {
    USERPROFILE: winHome,
    APPDATA: join(winHome, 'AppData', 'Roaming'),
    LOCALAPPDATA: join(winHome, 'AppData', 'Local'),
  };
  const win = resolvePaths(winEnv, 'win32');
  assert.equal(win.config, join(winEnv.APPDATA, 'freecode'));
  assert.equal(win.data, join(winEnv.LOCALAPPDATA, 'freecode'));
  assert.equal(win.database, join(win.data, 'freecode.db'));
  const fallback = resolvePaths({ USERPROFILE: winHome }, 'win32');
  assert.equal(fallback.config, join(winHome, 'AppData', 'Roaming', 'freecode'));
  assert.equal(fallback.data, join(winHome, 'AppData', 'Local', 'freecode'));
});

test('resolvePaths keeps XDG and FREECODE_DB overrides on every platform', () => {
  const cases = [
    { platform: 'linux' as const, env: { HOME: join(root, 'override-linux') } },
    { platform: 'darwin' as const, env: { HOME: join(root, 'override-mac') } },
    { platform: 'win32' as const, env: { USERPROFILE: join(root, 'override-win') } },
  ];
  for (const entry of cases) {
    const xdgConfig = join(root, 'xdg-config');
    const xdgData = join(root, 'xdg-data');
    const db = join(root, 'custom-freecode.db');
    const paths = resolvePaths(
      {
        ...entry.env,
        XDG_CONFIG_HOME: xdgConfig,
        XDG_DATA_HOME: xdgData,
        FREECODE_DB: db,
      },
      entry.platform,
    );
    assert.equal(paths.config, join(xdgConfig, 'freecode'));
    assert.equal(paths.data, join(xdgData, 'freecode'));
    assert.equal(paths.database, db);
    assert.equal(paths.credentials, join(xdgData, 'freecode', 'opencode-credentials.txt'));
  }
});

test('opencodeConfigPath keeps the XDG-style config directory OpenCode itself uses', () => {
  const home = join(root, 'opencode-home');
  assert.equal(
    opencodeConfigPath({ HOME: home }),
    join(home, '.config', 'opencode', 'opencode.json'),
  );
  const xdg = join(root, 'opencode-xdg');
  assert.equal(
    opencodeConfigPath({ HOME: home, XDG_CONFIG_HOME: xdg }),
    join(xdg, 'opencode', 'opencode.json'),
  );
});

test('opencodeConfigPath honours the OpenCode config overrides', () => {
  const home = join(root, 'opencode-override-home');
  const directory = join(root, 'opencode-override-dir');
  assert.equal(
    opencodeConfigPath({ HOME: home, OPENCODE_CONFIG_DIR: directory }),
    join(directory, 'opencode.json'),
  );
  const file = join(root, 'custom-opencode.json');
  assert.equal(
    opencodeConfigPath({ HOME: home, OPENCODE_CONFIG_DIR: directory, OPENCODE_CONFIG: file }),
    file,
  );
  assert.equal(
    opencodeConfigPath({ HOME: home, OPENCODE_CONFIG_DIR: '', XDG_CONFIG_HOME: join(root, 'x') }),
    join(root, 'x', 'opencode', 'opencode.json'),
  );
});

test('resolveCommand honours Windows suffixes and case-insensitive PATH', () => {
  const home = join(root, 'win-command-home');
  const bin = join(root, 'win-command-bin');
  mkdirSync(bin, { recursive: true });
  const cmd = join(bin, 'opencode.cmd');
  writeFileSync(cmd, '@echo off\n');
  const env = { USERPROFILE: home, pAtH: [join(root, 'empty'), bin].join(';') };
  assert.equal(resolveCommand('opencode', env, 'win32'), cmd);
  const exe = join(bin, 'opencode.exe');
  writeFileSync(exe, 'MZ');
  assert.equal(resolveCommand('opencode', env, 'win32'), exe);
  const fallbackDir = join(home, '.opencode', 'bin');
  mkdirSync(fallbackDir, { recursive: true });
  const fallback = join(fallbackDir, 'agy.cmd');
  writeFileSync(fallback, '');
  assert.equal(resolveCommand('agy', { USERPROFILE: home }, 'win32'), fallback);
  const linuxBin = join(root, 'linux-command-bin');
  mkdirSync(linuxBin, { recursive: true });
  writeFileSync(join(linuxBin, 'opencode.exe'), 'MZ');
  assert.equal(resolveCommand('opencode', { HOME: home, PATH: linuxBin }, 'linux'), null);
});

test('refreshCredentialsLater launches PowerShell on Windows and sh elsewhere', () => {
  const calls: RefreshLaunch[] = [];
  const fakeSpawn: RefreshSpawn = (command, args, options) => {
    calls.push({ command, args, options });
    return { on: () => undefined, unref: () => undefined };
  };
  const now = Date.now();
  const winPath = join(root, 'refresh-win', 'opencode-credentials.txt');
  refreshCredentialsLater(winPath, now, { platform: 'win32', spawn: fakeSpawn });
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.command, 'powershell.exe');
  assert.ok(calls[0]?.args.includes('-Command'));
  const script = calls[0]?.args.at(-1) ?? '';
  assert.ok(script.includes(`Move-Item -Force -LiteralPath '${winPath}.tmp'`));
  assert.ok(script.includes(`Remove-Item -Force -LiteralPath '${winPath}.lock'`));
  assert.equal(calls[0]?.options.windowsHide, true);
  assert.equal(calls[0]?.options.detached, true);
  assert.equal(existsSync(`${winPath}.lock`), true);
  refreshCredentialsLater(winPath, now + 10, { platform: 'win32', spawn: fakeSpawn });
  assert.equal(calls.length, 1);
  refreshCredentialsLater(winPath, now + 120_000, { platform: 'win32', spawn: fakeSpawn });
  assert.equal(calls.length, 2);

  const posixPath = join(root, 'refresh-posix', 'opencode-credentials.txt');
  refreshCredentialsLater(posixPath, now, { platform: 'linux', spawn: fakeSpawn });
  const posix = calls[2];
  assert.equal(posix?.command, 'sh');
  assert.equal(posix?.args[0], '-c');
  assert.equal(posix?.args[3], posixPath);
  assert.equal(posix?.options.windowsHide, undefined);
  assert.equal(existsSync(`${posixPath}.lock`), true);
});

test('refreshLaunch quotes PowerShell paths and keeps the POSIX script', () => {
  const winPath = join(root, "o'brien", 'opencode-credentials.txt');
  const command = 'C:\\Tools\\opencode.exe';
  const win = refreshLaunch(winPath, command, 'win32');
  assert.equal(win.command, 'powershell.exe');
  const script = win.args.at(-1) ?? '';
  assert.ok(script.includes("o''brien"));
  assert.ok(script.includes("'C:\\Tools\\opencode.exe'"));
  assert.ok(script.includes(`'${winPath.replaceAll("'", "''")}.tmp'`));
  assert.equal(win.options.windowsHide, true);
  const posix = refreshLaunch(winPath, 'opencode', 'linux');
  assert.equal(posix.command, 'sh');
  assert.equal(posix.args[2], 'sh');
  assert.equal(posix.args[3], winPath);
  assert.equal(posix.args[4], 'opencode');
  assert.equal(posix.args[1]?.includes('rm -f "$1.lock"'), true);
});

test('exitSignals includes SIGBREAK on Windows for terminal cleanup', () => {
  assert.deepEqual(exitSignals('win32'), ['SIGTERM', 'SIGHUP', 'SIGINT', 'SIGBREAK']);
  assert.deepEqual(exitSignals('linux'), ['SIGTERM', 'SIGHUP', 'SIGINT']);
  assert.deepEqual(exitSignals('darwin'), ['SIGTERM', 'SIGHUP', 'SIGINT']);
});
