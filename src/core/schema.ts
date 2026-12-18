import { err, ok, type Result } from './result.ts';
import { isRecord } from './pick.ts';

export type Issue = { readonly path: string; readonly message: string };

export interface Schema<T> {
  readonly parse: (input: unknown, path?: string) => Result<T, Issue>;
}

export interface OptionalSchema<T> extends Schema<T | undefined> {
  readonly optional: true;
}

export type Infer<S> = S extends Schema<infer T> ? T : never;

type Shape = Readonly<Record<string, Schema<unknown>>>;

type OptionalKey<S extends Shape> = {
  [K in keyof S]: S[K] extends OptionalSchema<unknown> ? K : never;
}[keyof S];

type Flatten<T> = { [K in keyof T]: T[K] } & {};

export type InferShape<S extends Shape> = Flatten<
  { readonly [K in Exclude<keyof S, OptionalKey<S>>]: Infer<S[K]> } & {
    readonly [K in OptionalKey<S>]?: Exclude<Infer<S[K]>, undefined>;
  }
>;

function join(path: string, key: string | number): string {
  return path === '' ? String(key) : `${path}.${key}`;
}

export function string(
  options: { readonly min?: number; readonly max?: number; readonly pattern?: RegExp } = {},
): Schema<string> {
  const { min = 0, max = 65536, pattern } = options;
  return {
    parse: (input, path = '') => {
      if (typeof input !== 'string') return err({ path, message: 'expected a string' });
      if (input.length < min) return err({ path, message: `expected at least ${min} characters` });
      if (input.length > max) return err({ path, message: `expected at most ${max} characters` });
      if (pattern !== undefined && !pattern.test(input)) {
        return err({ path, message: 'has an invalid format' });
      }
      return ok(input);
    },
  };
}

export function integer(
  options: { readonly min?: number; readonly max?: number } = {},
): Schema<number> {
  const { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = options;
  return {
    parse: (input, path = '') => {
      if (typeof input !== 'number' || !Number.isSafeInteger(input)) {
        return err({ path, message: 'expected an integer' });
      }
      if (input < min) return err({ path, message: `expected at least ${min}` });
      if (input > max) return err({ path, message: `expected at most ${max}` });
      return ok(input);
    },
  };
}

export function number(
  options: { readonly min?: number; readonly max?: number } = {},
): Schema<number> {
  const { min = -Number.MAX_VALUE, max = Number.MAX_VALUE } = options;
  return {
    parse: (input, path = '') => {
      if (typeof input !== 'number' || !Number.isFinite(input)) {
        return err({ path, message: 'expected a finite number' });
      }
      if (input < min) return err({ path, message: `expected at least ${min}` });
      if (input > max) return err({ path, message: `expected at most ${max}` });
      return ok(input);
    },
  };
}

export function boolean(): Schema<boolean> {
  return {
    parse: (input, path = '') =>
      typeof input === 'boolean' ? ok(input) : err({ path, message: 'expected a boolean' }),
  };
}

export function literal<const V extends string | number | boolean>(value: V): Schema<V> {
  return {
    parse: (input, path = '') =>
      input === value ? ok(value) : err({ path, message: `expected ${JSON.stringify(value)}` }),
  };
}

export function enumOf<const V extends readonly [string, ...string[]]>(
  values: V,
): Schema<V[number]> {
  return {
    parse: (input, path = '') => {
      const found = values.find((value) => value === input);
      if (found === undefined)
        return err({ path, message: `expected one of ${values.join(', ')}` });
      return ok(found);
    },
  };
}

export function array<T>(
  item: Schema<T>,
  options: { readonly min?: number; readonly max?: number } = {},
): Schema<readonly T[]> {
  const { min = 0, max = 10000 } = options;
  return {
    parse: (input, path = '') => {
      if (!Array.isArray(input)) return err({ path, message: 'expected an array' });
      if (input.length < min) return err({ path, message: `expected at least ${min} items` });
      if (input.length > max) return err({ path, message: `expected at most ${max} items` });
      const out: T[] = [];
      for (const [index, element] of input.entries()) {
        const parsed = item.parse(element, join(path, index));
        if (!parsed.ok) return parsed;
        out.push(parsed.value);
      }
      return ok(out);
    },
  };
}

export function object<S extends Shape>(shape: S): Schema<InferShape<S>> {
  const fields = Object.entries(shape);
  return {
    parse: (input, path = '') => {
      if (!isRecord(input)) return err({ path, message: 'expected an object' });
      const unknownKey = Object.keys(input).find((key) => !Object.hasOwn(shape, key));
      if (unknownKey !== undefined) {
        return err({ path: join(path, unknownKey), message: 'is not a known field' });
      }
      const out: Record<string, unknown> = {};
      for (const [key, field] of fields) {
        const parsed = field.parse(input[key], join(path, key));
        if (!parsed.ok) return parsed;
        if (parsed.value !== undefined) out[key] = parsed.value;
      }
      return ok(out as InferShape<S>);
    },
  };
}

export function optional<T>(schema: Schema<T>): OptionalSchema<T> {
  return {
    optional: true,
    parse: (input, path = '') => (input === undefined ? ok(undefined) : schema.parse(input, path)),
  };
}

export function nullable<T>(schema: Schema<T>): Schema<T | null> {
  return {
    parse: (input, path = '') => (input === null ? ok(null) : schema.parse(input, path)),
  };
}

export function record<T>(
  value: Schema<T>,
  key: Schema<string> = string(),
): Schema<Readonly<Record<string, T>>> {
  return {
    parse: (input, path = '') => {
      if (!isRecord(input)) return err({ path, message: 'expected an object' });
      const out: Record<string, T> = {};
      for (const [name, element] of Object.entries(input)) {
        const parsedKey = key.parse(name, join(path, name));
        if (!parsedKey.ok) return parsedKey;
        const parsed = value.parse(element, join(path, name));
        if (!parsed.ok) return parsed;
        out[name] = parsed.value;
      }
      return ok(out);
    },
  };
}

export function variant<V extends Readonly<Record<string, Schema<unknown>>>>(
  tag: string,
  variants: V,
): Schema<Infer<V[keyof V]>> {
  const names = Object.keys(variants);
  return {
    parse: (input, path = '') => {
      if (!isRecord(input)) return err({ path, message: 'expected an object' });
      const name = input[tag];
      if (typeof name !== 'string' || !Object.hasOwn(variants, name)) {
        return err({ path: join(path, tag), message: `expected one of ${names.join(', ')}` });
      }
      const chosen = variants[name];
      if (chosen === undefined) return err({ path: join(path, tag), message: 'is not known' });
      return chosen.parse(input, path) as Result<Infer<V[keyof V]>, Issue>;
    },
  };
}

export function refine<T>(schema: Schema<T>, check: (value: T) => Issue | null): Schema<T> {
  return {
    parse: (input, path = '') => {
      const parsed = schema.parse(input, path);
      if (!parsed.ok) return parsed;
      const issue = check(parsed.value);
      if (issue === null) return parsed;
      const at = issue.path === '' ? path : join(path, issue.path);
      return err({ path: at, message: issue.message });
    },
  };
}

export function unknown(): Schema<unknown> {
  return { parse: (input) => ok(input) };
}

export function parseJson(text: string): Result<unknown, Issue> {
  try {
    const value: unknown = JSON.parse(text);
    return ok(value);
  } catch {
    return err({ path: '', message: 'is not valid JSON' });
  }
}

export function parseJsonAs<T>(schema: Schema<T>, text: string): Result<T, Issue> {
  const json = parseJson(text);
  if (!json.ok) return json;
  return schema.parse(json.value);
}
