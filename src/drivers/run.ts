import { runAcp } from './acp.ts';
import { runAgy } from './agy.ts';
import { runOpencode } from './opencode.ts';
import type { Turn, TurnInput } from './types.ts';

export const runTurn = (input: TurnInput): Promise<Turn> => {
  const driver = input.lane.driver;
  switch (driver.kind) {
    case 'opencode':
      return runOpencode(input, driver.model);
    case 'agy':
      return runAgy(input, driver.model);
    case 'acp':
      return runAcp(input, driver.command, driver.args);
  }
};
