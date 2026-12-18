import { stripVTControlCharacters } from 'node:util';
import type { Entry } from './transcript.ts';

export const COPY_KEY = '\x19';

export const cleanCopyText = (text: string): string =>
  stripVTControlCharacters(text).replace(/\r\n?/gu, '\n').replaceAll('\0', '');

export const assistantResponses = (entries: readonly Entry[]): readonly string[] => {
  const responses: string[] = [];
  let parts: string[] = [];
  const flush = (): void => {
    const text = parts
      .map((part) => cleanCopyText(part).trim())
      .filter((part) => part !== '')
      .join('\n\n');
    if (text !== '') responses.push(text);
    parts = [];
  };
  for (const entry of entries) {
    if (entry.kind === 'user') {
      flush();
      continue;
    }
    if (entry.kind === 'assistant') parts.push(entry.text);
  }
  flush();
  return responses;
};

const transcriptBlock = (entry: Entry): string => {
  const text = cleanCopyText(entry.text).trim();
  if (text === '') return '';
  switch (entry.kind) {
    case 'user':
      return `You: ${text}`;
    case 'assistant':
      return `Assistant: ${text}`;
    case 'thought':
      return `Thinking: ${text}`;
    case 'tool':
      return `Tool: ${text}`;
    case 'heading':
      return `## ${text}`;
    case 'error':
      return `Error: ${text}`;
    case 'warn':
      return `Warning: ${text}`;
    default:
      return text;
  }
};

export const transcriptText = (entries: readonly Entry[]): string =>
  entries
    .map(transcriptBlock)
    .filter((block) => block !== '')
    .join('\n\n');

export type CopyTarget =
  { readonly kind: 'last'; readonly index: number } | { readonly kind: 'all' };

export type CopyOutcome =
  | { readonly ok: true; readonly label: string; readonly text: string }
  | { readonly ok: false; readonly message: string };

export const parseCopyArgument = (argument: string): CopyTarget | null => {
  const value = argument.trim();
  const keyword = value.toLowerCase();
  if (value === '' || keyword === 'last') return { kind: 'last', index: 1 };
  if (keyword === 'all') return { kind: 'all' };
  if (!/^[1-9]\d*$/u.test(value)) return null;
  const index = Number(value);
  if (!Number.isSafeInteger(index)) return null;
  return { kind: 'last', index };
};

export const copyOutcome = (entries: readonly Entry[], argument: string): CopyOutcome => {
  const target = parseCopyArgument(argument);
  if (target === null) return { ok: false, message: 'usage: /copy [all|last|n]' };
  if (target.kind === 'all') {
    const text = transcriptText(entries);
    if (text === '') return { ok: false, message: 'Transcript is empty' };
    return { ok: true, label: 'transcript', text };
  }
  const responses = assistantResponses(entries);
  if (responses.length === 0) {
    return { ok: false, message: 'No assistant response to copy yet' };
  }
  const text = responses.at(-target.index) ?? null;
  if (text === null) {
    return {
      ok: false,
      message: `No assistant response ${target.index} (only ${responses.length} available)`,
    };
  }
  const label = target.index === 1 ? 'last response' : `response ${target.index}`;
  return { ok: true, label, text };
};
