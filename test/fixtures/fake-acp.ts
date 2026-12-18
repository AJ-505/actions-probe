import { createInterface } from 'node:readline';

const mode = process.argv[2] ?? 'ok';
const write = (message: unknown): void => {
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...Object(message) })}\n`);
};
const update = (sessionUpdate: unknown): void =>
  write({ method: 'session/update', params: { sessionId: 'sess_1', update: sessionUpdate } });

let promptId: unknown = null;

createInterface({ input: process.stdin }).on('line', (line) => {
  const message = JSON.parse(line);
  if (message.method === 'initialize') write({ id: message.id, result: { protocolVersion: 1 } });
  if (message.method === 'session/new') {
    if (mode === 'auth')
      write({ id: message.id, error: { code: -32000, message: 'Authentication required' } });
    else write({ id: message.id, result: { sessionId: 'sess_1' } });
  }
  if (message.method === 'session/prompt') {
    if (mode === 'quota') {
      write({
        id: message.id,
        error: {
          code: -32003,
          message: 'Quota exceeded',
          data: { resetsAt: '2099-01-01T00:00:00Z' },
        },
      });
      return;
    }
    update({
      sessionUpdate: 'tool_call',
      toolCallId: 't1',
      title: 'Run tests',
      kind: 'execute',
      status: 'pending',
    });
    write({
      id: 99,
      method: 'session/request_permission',
      params: {
        sessionId: 'sess_1',
        options: [
          { optionId: 'no', kind: 'reject_once' },
          { optionId: 'yes', kind: 'allow_once' },
        ],
      },
    });
    promptId = message.id;
  }
  if (message.id === 99 && message.result !== undefined) {
    const approved = message.result.outcome.optionId === 'yes';
    update({
      sessionUpdate: 'tool_call_update',
      toolCallId: 't1',
      status: approved ? 'completed' : 'failed',
    });
    update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'All ' } });
    update({
      sessionUpdate: 'agent_message_chunk',
      content: { type: 'text', text: 'tests pass.' },
    });
    write({ id: promptId, result: { stopReason: 'end_turn' } });
  }
});
