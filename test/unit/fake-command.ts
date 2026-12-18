import { chmodSync, copyFileSync, existsSync, linkSync, mkdirSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';

export type FakeCommand = {
  readonly bin: string;
  readonly preload: string | null;
};

export const writeFakeCommand = (
  bin: string,
  name: string,
  posixScript: string,
  windowsScript: string,
): FakeCommand => {
  mkdirSync(bin, { recursive: true });
  if (process.platform !== 'win32') {
    const file = join(bin, name);
    writeFileSync(file, posixScript);
    chmodSync(file, 0o755);
    return { bin, preload: null };
  }
  const preload = join(bin, `${name}.preload.cjs`);
  writeFileSync(preload, windowsScript);
  const executable = join(bin, `${name}.exe`);
  if (!existsSync(executable)) {
    try {
      linkSync(process.execPath, executable);
    } catch {
      copyFileSync(process.execPath, executable);
    }
  }
  return { bin, preload };
};

export const activateFakeCommand = (command: FakeCommand): (() => void) => {
  const previousPath = process.env.PATH;
  const previousOptions = process.env.NODE_OPTIONS;
  process.env.PATH = `${command.bin}${delimiter}${previousPath ?? ''}`;
  if (command.preload !== null) {
    const preload = `--require="${command.preload.replaceAll('\\', '/')}"`;
    process.env.NODE_OPTIONS =
      previousOptions === undefined || previousOptions === ''
        ? preload
        : `${previousOptions} ${preload}`;
  }
  return () => {
    if (previousPath === undefined) delete process.env.PATH;
    else process.env.PATH = previousPath;
    if (previousOptions === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = previousOptions;
  };
};
