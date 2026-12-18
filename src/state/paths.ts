import { homedir } from 'node:os';
import { join } from 'node:path';

export type Paths = {
  readonly config: string;
  readonly userModels: string;
  readonly userLanes: string;
  readonly settings: string;
  readonly data: string;
  readonly database: string;
  readonly credentials: string;
  readonly logs: string;
};

const homeDirectory = (
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
): string => {
  if (platform === 'win32') return env.USERPROFILE ?? env.HOME ?? homedir();
  return env.HOME ?? homedir();
};

const configBase = (
  env: Readonly<Record<string, string | undefined>>,
  home: string,
  platform: NodeJS.Platform,
): string => {
  const xdg = env.XDG_CONFIG_HOME;
  if (xdg !== undefined) return xdg;
  if (platform === 'darwin') return join(home, 'Library', 'Application Support');
  if (platform === 'win32') return env.APPDATA ?? join(home, 'AppData', 'Roaming');
  return join(home, '.config');
};

const dataBase = (
  env: Readonly<Record<string, string | undefined>>,
  home: string,
  platform: NodeJS.Platform,
): string => {
  const xdg = env.XDG_DATA_HOME;
  if (xdg !== undefined) return xdg;
  if (platform === 'darwin') return join(home, 'Library', 'Application Support');
  if (platform === 'win32') return env.LOCALAPPDATA ?? join(home, 'AppData', 'Local');
  return join(home, '.local', 'share');
};

export const resolvePaths = (
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform = process.platform,
): Paths => {
  const home = homeDirectory(env, platform);
  const config = join(configBase(env, home, platform), 'freecode');
  const data = join(dataBase(env, home, platform), 'freecode');
  return {
    config,
    userModels: join(config, 'models.json'),
    userLanes: join(config, 'lanes.json'),
    settings: join(config, 'settings.json'),
    data,
    database: env.FREECODE_DB ?? join(data, 'freecode.db'),
    credentials: join(data, 'opencode-credentials.txt'),
    logs: join(data, 'logs'),
  };
};
