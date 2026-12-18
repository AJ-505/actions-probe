const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const dayStart = (at: number): number => {
  const date = new Date(at);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

export const relativeTime = (now: number, then: number): string => {
  const elapsed = Math.max(0, now - then);
  if (elapsed < MINUTE) return 'just now';
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m ago`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h ago`;
  if (dayStart(now) - dayStart(then) <= DAY + HOUR) return 'Yesterday';
  const date = new Date(then);
  const month = MONTHS[date.getMonth()] ?? '';
  const sameYear = new Date(now).getFullYear() === date.getFullYear();
  return `${month} ${date.getDate()}${sameYear ? '' : ` ${date.getFullYear()}`}`;
};

export const shortenPath = (path: string, home: string): string => {
  if (home === '' || home === '/') return path;
  if (path === home) return '~';
  return path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path;
};

export const expandHomePath = (path: string, home: string): string => {
  if (home === '') return path;
  if (path === '~') return home;
  if (path.startsWith('~/')) return `${home}/${path.slice(2)}`;
  return path;
};

export const countLabel = (count: number, noun: string): string =>
  `${count.toLocaleString('en-US')} ${noun}${count === 1 ? '' : 's'}`;

export const savedLabel = (usd: number): string => {
  if (usd > 0 && usd < 0.01) return '<$0.01 saved';
  const amount = Math.max(0, usd).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `$${amount} saved`;
};
