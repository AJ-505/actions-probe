import type { Lane } from '../../catalog/lanes.ts';

export const providerName = (lane: Lane): string => lane.label.split(', ')[0] ?? lane.label;

export const readyProviders = (
  lanes: readonly Lane[],
  ready: (laneId: string) => boolean,
): string[] => [
  ...new Set(lanes.filter((lane) => ready(lane.id)).map((lane) => providerName(lane))),
];
