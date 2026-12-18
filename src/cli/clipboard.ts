import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';

export type ClipboardCommand = {
  readonly command: string;
  readonly args: readonly string[];
};

export type ClipboardRunner = (
  command: string,
  args: readonly string[],
  input: string,
) => Promise<boolean>;

export type ClipboardDeps = {
  readonly write?: ((sequence: string) => void) | null;
  readonly run?: ClipboardRunner;
  readonly platform?: NodeJS.Platform;
  readonly maxOsc52Bytes?: number;
};

export type ClipboardResult = {
  readonly ok: boolean;
  readonly osc52: boolean;
  readonly host: string | null;
};

export const OSC52_START = '\x1b]52;c;';
export const OSC52_END = '\x1b\\';
export const DEFAULT_MAX_OSC52_BYTES = 512 * 1024;

export const encodeBase64 = (text: string): string => Buffer.from(text, 'utf8').toString('base64');

export const osc52Sequence = (text: string): string =>
  `${OSC52_START}${encodeBase64(text)}${OSC52_END}`;

export const clipboardClean = (text: string): string => text.replaceAll('\0', '');

export const hostClipboardCommands = (platform: NodeJS.Platform): readonly ClipboardCommand[] => {
  if (platform === 'darwin') return [{ command: 'pbcopy', args: [] }];
  if (platform === 'win32') return [{ command: 'clip.exe', args: [] }];
  return [
    { command: 'wl-copy', args: [] },
    { command: 'xclip', args: ['-selection', 'clipboard'] },
    { command: 'xsel', args: ['--clipboard', '--input'] },
    { command: 'pbcopy', args: [] },
    { command: 'clip.exe', args: [] },
  ];
};

const runProcess: ClipboardRunner = (command, args, input) =>
  new Promise((resolve) => {
    let done = false;
    let timer: NodeJS.Timeout | null = null;
    const finish = (ok: boolean): void => {
      if (done) return;
      done = true;
      if (timer !== null) clearTimeout(timer);
      resolve(ok);
    };
    const child = spawn(command, [...args], {
      stdio: ['pipe', 'ignore', 'ignore'],
      windowsHide: true,
    });
    timer = setTimeout(() => {
      child.kill();
      finish(false);
    }, 2_000);
    child.once('error', () => finish(false));
    child.once('close', (code) => finish(code === 0));
    const stdin = child.stdin;
    if (stdin === null) {
      child.kill();
      finish(false);
      return;
    }
    stdin.once('error', () => {
      child.kill();
      finish(false);
    });
    stdin.end(input, 'utf8');
  });

const terminalWriter = (deps: ClipboardDeps): ((sequence: string) => void) | null => {
  if (deps.write === null) return null;
  if (deps.write !== undefined) return deps.write;
  if (process.stdout.isTTY !== true) return null;
  return (sequence) => {
    process.stdout.write(sequence);
  };
};

export const writeClipboard = async (
  raw: string,
  deps: ClipboardDeps = {},
): Promise<ClipboardResult> => {
  const text = clipboardClean(raw);
  if (text === '') return { ok: false, osc52: false, host: null };
  const runner = deps.run ?? runProcess;
  const platform = deps.platform ?? process.platform;
  const limit = deps.maxOsc52Bytes ?? DEFAULT_MAX_OSC52_BYTES;
  const writer = terminalWriter(deps);
  let osc52 = false;
  if (writer !== null && Buffer.byteLength(text, 'utf8') <= limit) {
    writer(osc52Sequence(text));
    osc52 = true;
  }
  let host: string | null = null;
  for (const candidate of hostClipboardCommands(platform)) {
    const written = await runner(candidate.command, candidate.args, text);
    if (written) {
      host = candidate.command;
      break;
    }
  }
  return { ok: osc52 || host !== null, osc52, host };
};
