import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';

export const interactive = (): boolean =>
  process.stdin.isTTY === true && process.stdout.isTTY === true;

export const ask = async (question: string): Promise<string> => {
  const reader = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await reader.question(question);
  reader.close();
  return answer.trim();
};

export const confirm = async (question: string, yes: boolean): Promise<boolean> => {
  if (yes) return true;
  if (!interactive()) return false;
  const answer = (await ask(`${question} [Y/n] `)).toLowerCase();
  return answer === '' || answer === 'y' || answer === 'yes';
};

export const confirmChoice = async (question: string, defaultYes: boolean): Promise<boolean> => {
  if (!interactive()) return false;
  const hint = defaultYes ? '[Y/n]' : '[y/N]';
  const answer = (await ask(`${question} ${hint} `)).toLowerCase();
  if (answer === '') return defaultYes;
  return answer === 'y' || answer === 'yes';
};

export type SecretStep =
  | { readonly kind: 'done'; readonly value: string }
  | { readonly kind: 'cancel' }
  | { readonly kind: 'backspace'; readonly value: string; readonly echo: boolean }
  | { readonly kind: 'append'; readonly value: string };

export const secretStep = (value: string, character: string): SecretStep => {
  if (character === '\r' || character === '\n') return { kind: 'done', value: value.trim() };
  if (character === '\u0003') return { kind: 'cancel' };
  if (character === '\u007f' || character === '\b') {
    return { kind: 'backspace', value: value.slice(0, -1), echo: value.length > 0 };
  }
  return { kind: 'append', value: `${value}${character}` };
};

export const askSecret = (question: string): Promise<string> =>
  new Promise((resolve) => {
    const input = process.stdin;
    let value = '';
    process.stdout.write(question);
    input.setRawMode(true);
    input.resume();
    input.setEncoding('utf8');
    const done = (text: string): void => {
      input.off('data', onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
      resolve(text.trim());
    };
    const onData = (chunk: string): void => {
      for (const character of chunk) {
        const step = secretStep(value, character);
        if (step.kind === 'done') return done(step.value);
        if (step.kind === 'cancel') {
          done('');
          process.exit(130);
          return;
        }
        if (step.kind === 'backspace') {
          if (step.echo) process.stdout.write('\b \b');
          value = step.value;
          continue;
        }
        value = step.value;
        process.stdout.write('•');
      }
    };
    input.on('data', onData);
  });

export const readStdin = async (): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8').trim();
};

export type ClipboardReader = readonly [string, readonly string[]];

const UNIX_CLIPBOARD_READERS: readonly ClipboardReader[] = [
  ['wl-paste', ['--no-newline']],
  ['xclip', ['-selection', 'clipboard', '-o']],
  ['xsel', ['--clipboard', '--output']],
  ['pbpaste', []],
];

const DARWIN_CLIPBOARD_READERS: readonly ClipboardReader[] = [['pbpaste', []]];

const WINDOWS_CLIPBOARD_READERS: readonly ClipboardReader[] = [
  ['powershell.exe', ['-NoProfile', '-Command', 'Get-Clipboard']],
];

export const clipboardReaders = (
  platform: NodeJS.Platform = process.platform,
): readonly ClipboardReader[] => {
  if (platform === 'darwin') return DARWIN_CLIPBOARD_READERS;
  if (platform === 'win32') return WINDOWS_CLIPBOARD_READERS;
  return UNIX_CLIPBOARD_READERS;
};

export const readClipboard = (platform: NodeJS.Platform = process.platform): string | null => {
  for (const [command, args] of clipboardReaders(platform)) {
    const read = spawnSync(command, [...args], {
      encoding: 'utf8',
      timeout: 3_000,
      windowsHide: true,
    });
    if (read.status === 0 && read.stdout.trim() !== '') return read.stdout.trim();
  }
  return null;
};

export const browserCommand = (platform: NodeJS.Platform = process.platform): string => {
  if (platform === 'darwin') return 'open';
  if (platform === 'win32') return 'explorer';
  return 'xdg-open';
};

export const openInBrowser = (
  url: string,
  platform: NodeJS.Platform = process.platform,
): boolean => {
  const child = spawn(browserCommand(platform), [url], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.on('error', () => undefined);
  child.unref();
  return true;
};
