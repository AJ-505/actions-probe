import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handoffNote, quietFailure } from '../../src/handoff/note.ts';

const failure = (shape: string) => ({ shape });

test('handoff notes are quiet and shared by CLI and TUI', () => {
  assert.equal(
    handoffNote('Lane A', 'Lane B', failure('rate')),
    'Rate limit reached, handoff from Lane A to Lane B',
  );
  assert.equal(
    handoffNote('Lane A', 'Lane B', failure('spent')),
    'Usage limit reached, handoff from Lane A to Lane B',
  );
  assert.equal(
    handoffNote('Lane A', 'Lane B', failure('capacity')),
    'Handoff from Lane A to Lane B',
  );
  assert.equal(quietFailure(failure('rate')), true);
  assert.equal(quietFailure(failure('spent')), true);
  assert.equal(quietFailure(failure('capacity')), false);
});
