#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const target = join(root, 'dist', process.platform === 'win32' ? 'freecode.exe' : 'freecode');
const child = spawn(target, process.argv.slice(2), { stdio: 'inherit', windowsHide: true });

const forward = (signal) => {
  child.kill(signal);
};

process.on('SIGINT', () => forward('SIGINT'));
process.on('SIGTERM', () => forward('SIGTERM'));
if (process.platform !== 'win32') {
  process.on('SIGHUP', () => forward('SIGHUP'));
}

child.on('error', (error) => {
  console.error(`freecode: cannot start ${target}: ${error.message}`);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal !== null) {
    process.kill(process.pid, signal);
    return;
  }
  process.exitCode = code ?? 1;
});
