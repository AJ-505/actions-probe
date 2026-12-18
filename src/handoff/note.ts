type HandoffFailure = { readonly shape: string };

export const handoffNote = (from: string, to: string, failure: HandoffFailure): string => {
  if (failure.shape === 'rate') return `Rate limit reached, handoff from ${from} to ${to}`;
  if (failure.shape === 'spent') return `Usage limit reached, handoff from ${from} to ${to}`;
  return `Handoff from ${from} to ${to}`;
};

export const quietFailure = (failure: HandoffFailure): boolean =>
  failure.shape === 'rate' || failure.shape === 'spent';
