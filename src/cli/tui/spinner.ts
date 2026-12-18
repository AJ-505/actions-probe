const BRAILLE = 0x2800;

const DOTS: readonly (readonly [number, number])[] = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
];

const braille = (mask: number): string => {
  let bits = 0;
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 2; column += 1) {
      if ((mask & (1 << (row * 2 + column))) !== 0) bits |= DOTS[row]?.[column] ?? 0;
    }
  }
  return String.fromCodePoint(BRAILLE + bits);
};

const SWEEP = [0x14, 0x14, 0x14, 0x1c, 0x3c, 0x38, 0x28, 0x28, 0x28, 0x38, 0x3c, 0x1c];

export const SPINNER: readonly string[] = SWEEP.map(braille);

export const SPINNER_INTERVAL = 100;
