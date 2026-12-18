import type { Settings } from '../catalog/settings.ts';
import { DEFAULT_POLICY, type Policy } from './route.ts';

export const policyFrom = (settings: Settings): Policy => ({
  ...DEFAULT_POLICY,
  calendar: settings.calendar ?? DEFAULT_POLICY.calendar,
  supervised: settings.supervised ?? DEFAULT_POLICY.supervised,
  allowTraining: settings.allowTraining ?? DEFAULT_POLICY.allowTraining,
  allowGrey: settings.allowGrey ?? DEFAULT_POLICY.allowGrey,
  disabledLanes: settings.disabledLanes ?? DEFAULT_POLICY.disabledLanes,
  pinnedLane: settings.pinnedLane ?? DEFAULT_POLICY.pinnedLane,
  pace: { ...DEFAULT_POLICY.pace, execute: settings.executePace ?? DEFAULT_POLICY.pace.execute },
  speedWeight: settings.speedWeight ?? DEFAULT_POLICY.speedWeight,
});
