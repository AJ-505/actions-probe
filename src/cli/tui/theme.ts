export type Depth = 'truecolor' | 'ansi256' | 'ansi16' | 'none';

export type Tone =
  | 'ink'
  | 'panel'
  | 'card'
  | 'border'
  | 'mint'
  | 'mintBright'
  | 'mintShade'
  | 'pill'
  | 'chip'
  | 'text'
  | 'muted'
  | 'dim'
  | 'lavender'
  | 'red'
  | 'amber';

export type Theme = {
  readonly depth: Depth;
  readonly fill: boolean;
  readonly fg: Readonly<Record<Tone, string>>;
  readonly bg: Readonly<Record<Tone, string>>;
};

type Swatch = { readonly rgb: readonly [number, number, number]; readonly ansi16: number };

const PALETTE: Readonly<Record<Tone, Swatch>> = {
  ink: { rgb: [11, 15, 14], ansi16: 30 },
  panel: { rgb: [16, 23, 22], ansi16: 30 },
  card: { rgb: [20, 29, 27], ansi16: 90 },
  border: { rgb: [38, 50, 46], ansi16: 90 },
  mint: { rgb: [110, 231, 168], ansi16: 92 },
  mintBright: { rgb: [150, 242, 192], ansi16: 92 },
  mintShade: { rgb: [44, 122, 86], ansi16: 32 },
  pill: { rgb: [21, 52, 41], ansi16: 90 },
  chip: { rgb: [30, 40, 37], ansi16: 90 },
  text: { rgb: [223, 232, 227], ansi16: 97 },
  muted: { rgb: [127, 140, 135], ansi16: 37 },
  dim: { rgb: [84, 96, 92], ansi16: 90 },
  lavender: { rgb: [168, 164, 246], ansi16: 95 },
  red: { rgb: [255, 123, 114], ansi16: 91 },
  amber: { rgb: [242, 196, 109], ansi16: 93 },
};

const SURFACES: ReadonlySet<Tone> = new Set(['ink', 'panel', 'card']);

const cubeLevel = (value: number): number =>
  value < 48 ? 0 : value < 115 ? 1 : Math.min(5, Math.floor((value - 35) / 40));

const CUBE_STEPS = [0, 95, 135, 175, 215, 255];

const ansi256 = (rgb: readonly [number, number, number]): number => {
  const [red, green, blue] = rgb;
  const levels = [cubeLevel(red), cubeLevel(green), cubeLevel(blue)];
  const cube = 16 + 36 * (levels[0] ?? 0) + 6 * (levels[1] ?? 0) + (levels[2] ?? 0);
  const cubeError = levels.reduce(
    (sum, level, index) => sum + ((CUBE_STEPS[level] ?? 0) - (rgb[index] ?? 0)) ** 2,
    0,
  );
  const average = (red + green + blue) / 3;
  const grayIndex = Math.max(0, Math.min(23, Math.round((average - 8) / 10)));
  const grayValue = 8 + grayIndex * 10;
  const grayError = rgb.reduce((sum, value) => sum + (grayValue - value) ** 2, 0);
  return grayError < cubeError ? 232 + grayIndex : cube;
};

const sequence = (depth: Depth, swatch: Swatch, layer: 'fg' | 'bg'): string => {
  const [red, green, blue] = swatch.rgb;
  const base = layer === 'fg' ? 38 : 48;
  if (depth === 'truecolor') return `\x1b[${base};2;${red};${green};${blue}m`;
  if (depth === 'ansi256') return `\x1b[${base};5;${ansi256(swatch.rgb)}m`;
  if (depth === 'ansi16') return `\x1b[${layer === 'fg' ? swatch.ansi16 : swatch.ansi16 + 10}m`;
  return '';
};

const mapTones = (pick: (tone: Tone) => string): Readonly<Record<Tone, string>> => ({
  ink: pick('ink'),
  panel: pick('panel'),
  card: pick('card'),
  border: pick('border'),
  mint: pick('mint'),
  mintBright: pick('mintBright'),
  mintShade: pick('mintShade'),
  pill: pick('pill'),
  chip: pick('chip'),
  text: pick('text'),
  muted: pick('muted'),
  dim: pick('dim'),
  lavender: pick('lavender'),
  red: pick('red'),
  amber: pick('amber'),
});

export const makeTheme = (depth: Depth, fill: boolean): Theme => ({
  depth,
  fill: fill && depth !== 'none',
  fg: mapTones((tone) => sequence(depth, PALETTE[tone], 'fg')),
  bg: mapTones((tone) => (!fill && SURFACES.has(tone) ? '' : sequence(depth, PALETTE[tone], 'bg'))),
});

export const detectDepth = (env: Readonly<Record<string, string | undefined>>): Depth => {
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== '') return 'none';
  const term = env.TERM ?? '';
  if (term === 'dumb') return 'none';
  const colorterm = (env.COLORTERM ?? '').toLowerCase();
  if (colorterm === 'truecolor' || colorterm === '24bit') return 'truecolor';
  const program = env.TERM_PROGRAM ?? '';
  if (['iTerm.app', 'WezTerm', 'vscode', 'ghostty', 'Hyper'].includes(program)) return 'truecolor';
  if (term.includes('direct') || term === 'xterm-kitty' || term === 'alacritty') return 'truecolor';
  if (term.includes('256')) return 'ansi256';
  return 'ansi16';
};

const hex = (value: number): string => value.toString(16).padStart(2, '0');

export const cursorColor = (depth: Depth): string => {
  if (depth === 'none') return '';
  const [red, green, blue] = PALETTE.mint.rgb;
  return `\x1b]12;#${hex(red)}${hex(green)}${hex(blue)}\x07`;
};
