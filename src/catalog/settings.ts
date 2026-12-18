import {
  array,
  boolean,
  integer,
  literal,
  nullable,
  number,
  object,
  optional,
  string,
  type Infer,
} from '../core/schema.ts';

export const settingsSchema = object({
  version: literal(1),
  calendar: optional(
    object({
      days: array(integer({ min: 0, max: 6 }), { min: 1, max: 7 }),
      startHour: number({ min: 0, max: 24 }),
      endHour: number({ min: 0, max: 24 }),
      utcOffsetMinutes: integer({ min: -720, max: 840 }),
    }),
  ),
  supervised: optional(boolean()),
  allowTraining: optional(boolean()),
  allowGrey: optional(boolean()),
  disabledLanes: optional(array(string({ max: 80 }))),
  pinnedLane: optional(nullable(string({ max: 80 }))),
  executePace: optional(number({ min: 1, max: 600 })),
  speedWeight: optional(number({ min: 0, max: 40 })),
});

export type Settings = Infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = { version: 1 };
