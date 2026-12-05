// The part of Devvit's Redis the game uses, as a type of its own, so the rules of the post office
// (./pp.ts, ./daily.ts) can be run against the real client on Reddit and against a plain in-memory
// one in the tests (./fakeKv.ts). The method names and shapes are Devvit's (@devvit/redis).
export type ZMember = { member: string; score: number };
export type Kv = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<unknown>;
  del(...keys: string[]): Promise<unknown>;
  incrBy(key: string, value: number): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hSet(key: string, fieldValues: Record<string, string>): Promise<unknown>;
  /** sets the field only when it is not there yet: 1 when it was set, 0 when it was already there */
  hSetNX(key: string, field: string, value: string): Promise<number>;
  hMGet(key: string, fields: string[]): Promise<(string | null)[]>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hDel(key: string, fields: string[]): Promise<unknown>;
  hIncrBy(key: string, field: string, value: number): Promise<number>;
  zAdd(key: string, ...members: ZMember[]): Promise<unknown>;
  zCard(key: string): Promise<number>;
  zRank(key: string, member: string): Promise<number | undefined>;
  zRem(key: string, members: string[]): Promise<number>;
  zRange(key: string, start: number, stop: number, options?: { reverse?: boolean; by: 'score' | 'lex' | 'rank' }): Promise<ZMember[]>;
};
