// A Redis that lives in one object, for the tests and for trying the server on a desk
// (never used on Reddit). It keeps Redis's own order in a sorted set: by score, then by member.
import type { Kv, ZMember } from './kv';

export type FakeKv = Kv & {
  /** every key now held, for looking inside from a test */
  keys(): string[];
  /** how many calls were made, by method name */
  calls: Record<string, number>;
  /** seconds given to `expire`, by key (nothing is ever really removed) */
  expires: Map<string, number>;
};

export const fakeKv = (): FakeKv => {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Map<string, number>>();
  const expires = new Map<string, number>();
  const calls: Record<string, number> = {};
  const count = (name: string) => {
    calls[name] = (calls[name] ?? 0) + 1;
  };
  const hash = (key: string): Map<string, string> => {
    const had = hashes.get(key);
    if (had) return had;
    const made = new Map<string, string>();
    hashes.set(key, made);
    return made;
  };
  const sorted = (key: string): ZMember[] =>
    [...(zsets.get(key) ?? new Map<string, number>())]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => a.score - b.score || (a.member < b.member ? -1 : a.member > b.member ? 1 : 0));
  return {
    calls,
    expires,
    keys: () => [...strings.keys(), ...hashes.keys(), ...zsets.keys()],
    get: (key) => {
      count('get');
      return Promise.resolve(strings.get(key));
    },
    set: (key, value) => {
      count('set');
      strings.set(key, value);
      return Promise.resolve('OK');
    },
    del: (...keys) => {
      count('del');
      for (const k of keys) {
        strings.delete(k);
        hashes.delete(k);
        zsets.delete(k);
      }
      return Promise.resolve();
    },
    incrBy: (key, value) => {
      count('incrBy');
      const n = Number(strings.get(key) ?? '0') + value;
      strings.set(key, `${n}`);
      return Promise.resolve(n);
    },
    expire: (key, seconds) => {
      count('expire');
      expires.set(key, seconds);
      return Promise.resolve();
    },
    hGet: (key, field) => {
      count('hGet');
      return Promise.resolve(hashes.get(key)?.get(field));
    },
    hSet: (key, fieldValues) => {
      count('hSet');
      const h = hash(key);
      for (const [f, v] of Object.entries(fieldValues)) h.set(f, v);
      return Promise.resolve(Object.keys(fieldValues).length);
    },
    hSetNX: (key, field, value) => {
      count('hSetNX');
      const h = hash(key);
      if (h.has(field)) return Promise.resolve(0);
      h.set(field, value);
      return Promise.resolve(1);
    },
    hMGet: (key, fields) => {
      count('hMGet');
      const h = hashes.get(key);
      return Promise.resolve(fields.map((f) => h?.get(f) ?? null));
    },
    hGetAll: (key) => {
      count('hGetAll');
      return Promise.resolve(Object.fromEntries(hashes.get(key) ?? []));
    },
    hDel: (key, fields) => {
      count('hDel');
      const h = hashes.get(key);
      for (const f of fields) h?.delete(f);
      return Promise.resolve(fields.length);
    },
    hIncrBy: (key, field, value) => {
      count('hIncrBy');
      const h = hash(key);
      const n = Number(h.get(field) ?? '0') + value;
      h.set(field, `${n}`);
      return Promise.resolve(n);
    },
    zAdd: (key, ...members) => {
      count('zAdd');
      const z = zsets.get(key) ?? new Map<string, number>();
      zsets.set(key, z);
      for (const m of members) z.set(m.member, m.score);
      return Promise.resolve(members.length);
    },
    zCard: (key) => {
      count('zCard');
      return Promise.resolve(zsets.get(key)?.size ?? 0);
    },
    zRank: (key, member) => {
      count('zRank');
      const at = sorted(key).findIndex((m) => m.member === member);
      return Promise.resolve(at < 0 ? undefined : at);
    },
    zRem: (key, members) => {
      count('zRem');
      const z = zsets.get(key);
      let n = 0;
      for (const m of members) if (z?.delete(m)) n++;
      return Promise.resolve(n);
    },
    zRange: (key, start, stop, options) => {
      count('zRange');
      const all = sorted(key);
      if (options?.reverse) all.reverse();
      const to = stop < 0 ? all.length + stop : stop;
      return Promise.resolve(all.slice(start, to + 1));
    },
  };
};
