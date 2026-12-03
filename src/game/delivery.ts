// The rules of a portrait delivery, with no browser in them: the level, the
// tools, how mail flies, and the record of a delivery. The page plays with
// this; the server re-runs every submitted record with the same code, so a
// result on the board is a result that really arrives.
import { KITE, LETTER, dropsIn, stepMail } from './physics';
import type { Carrier, Mail } from './physics';

/** Bump when anything in this file changes a flight. Old records replay under the rules they were made with. */
export const ENGINE = 1;
export const GRAVITY = 56.25;
export const MAX_TOOLS = 8;

export type ToolKind = 'brazier' | 'bellows' | 'drum';
export type Tool = { kind: ToolKind; x: number; y: number; dir: number };
export const BRAZIER = { reach: 29, half: 1, lift: -32.9 };
export const BELLOWS = { reach: 12, tall: 4, push: 16 };

export type Level = {
  id: string;
  name: string;
  W: number;
  H: number;
  rows: string[];
  jar: { x: number; y: number };
  start: { x: number; y: number };
  /** places the courier can get to and stand on: tools may only stand here, throws may only start here */
  reachable: (x: number, y: number) => boolean;
};

export const cell = (L: Level, x: number, y: number): string => (x < 0 || x >= L.W || y < 0 ? '.' : y >= L.H ? '#' : (L.rows[y]?.[x] ?? '.'));
export const isSolid = (L: Level, x: number, y: number) => cell(L, x, y) === '#';
export const isDeck = (L: Level, x: number, y: number) => cell(L, x, y) === '=' || cell(L, x, y) === 'L';
export const isLadder = (L: Level, x: number, y: number) => cell(L, x, y) === 'l' || cell(L, x, y) === 'L';
export const canStand = (L: Level, x: number, y: number) => !isSolid(L, x, y) && cell(L, x, y) !== 'a' && (isSolid(L, x, y + 1) || isDeck(L, x, y + 1));

/** Day 1: the Wild Goose Tower. A jar under the top eave, a silk banner in the way, a scaffold to climb. */
export const TOWER = { ground: 38, scaffold: [31, 24, 17, 11], scaffoldTo: 6, screen: { x: 10, from: 6, to: 10 }, ladderX: 2, towerX: 14, towerTop: 12, jar: { x: 17, y: 11 }, eaveY: 5, eaveFrom: 12, start: { x: 9, y: 37 } };
export const towerLevel = (): Level => {
  const T = TOWER;
  const W = 22;
  const H = 40;
  const rows: string[] = [];
  for (let y = 0; y < H; y++) {
    let r = '';
    for (let x = 0; x < W; x++) {
      let ch = '.';
      if (y >= T.ground) ch = '#';
      else if (x >= T.towerX && x <= 20 && y >= T.towerTop) ch = '#';
      else if (y === T.eaveY && x >= T.eaveFrom) ch = '#';
      else if (x === T.screen.x && y >= T.screen.from && y <= T.screen.to) ch = '#';
      else if (T.scaffold.includes(y) && x >= 1 && x <= T.scaffoldTo) ch = x === T.ladderX ? 'L' : '=';
      else if (x === T.ladderX && y > (T.scaffold[T.scaffold.length - 1] ?? 0) && y < T.ground) ch = 'l';
      if (x === T.jar.x && y === T.jar.y) ch = 'a';
      r += ch;
    }
    rows.push(r);
  }
  const L: Level = {
    id: 'tang-tower-1',
    name: 'The Wild Goose Tower',
    W,
    H,
    rows,
    jar: T.jar,
    start: T.start,
    reachable: (x, y) => canStand(L, x, y) && (y === T.ground - 1 ? x < T.towerX : x >= 1 && x <= T.scaffoldTo && T.scaffold.includes(y + 1)),
  };
  return L;
};

export const flowAt = (ts: Tool[], x: number, y: number): { x: number; y: number } => {
  let fx = 0;
  let fy = 0;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (const t of ts) {
    if (t.kind === 'brazier') {
      if (Math.abs(cx - t.x) <= BRAZIER.half && cy <= t.y && cy > t.y - BRAZIER.reach) fy += BRAZIER.lift;
    } else if (t.kind === 'bellows') {
      const d = (cx - t.x) * t.dir;
      if (d >= 1 && d <= BELLOWS.reach && cy <= t.y && cy > t.y - BELLOWS.tall) fx += BELLOWS.push * t.dir;
    }
  }
  return { x: fx, y: fy };
};

export type Trail = { x: number; y: number }[];
/** Flies one piece of mail through a set of tools. Deterministic: same inputs, same flight, on any machine. */
export const fly = (L: Level, ts: Tool[], m: Mail, carrier: Carrier, trail: Trail | null): 'in' | 'miss' => {
  const place = { gravity: GRAVITY, flow: (x: number, y: number) => flowAt(ts, x, y) };
  for (let i = 0; i < 120 * 12; i++) {
    const prevY = m.y;
    stepMail(m, place, carrier, 1 / 120);
    if (trail && i % 3 === 0) trail.push({ x: m.x, y: m.y });
    const cx = Math.floor(m.x);
    const cy = Math.floor(m.y);
    if (cell(L, cx, cy) === 'a') return dropsIn(prevY, m, cy) ? 'in' : 'miss';
    if (m.vy > 0 && prevY < cy + 0.45 && ts.some((t) => t.kind === 'drum' && t.x === cx && t.y === cy)) {
      m.vy = -Math.abs(m.vy) * 0.92; // a drum skin throws it back up
      m.y = cy - 0.01;
      continue;
    }
    if (cx < 0 || cx >= L.W || cy >= L.H || cy < -6) return 'miss';
    if (cy >= 0 && (isSolid(L, cx, cy) || isDeck(L, cx, cy))) return 'miss';
  }
  return 'miss';
};

/* ---------- the record of a delivery ---------- */

/** t: tools as [kind, x, y, dir]; m: hand x, hand y, vx, vy, kite (0/1), courier x, courier feet y; s: what the letter says */
export type Delivery = { v: number; t: [ToolKind, number, number, number][]; m: [number, number, number, number, number, number, number]; s: string };

export const encode = (d: Delivery): string => btoa(unescape(encodeURIComponent(JSON.stringify(d))));
export const decode = (code: string): Delivery | null => {
  try {
    const d: unknown = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if (typeof d !== 'object' || d === null || !('v' in d) || !('t' in d) || !('m' in d)) return null;
    const { v, t, m } = d;
    const said = 's' in d && typeof d.s === 'string' ? d.s : '';
    if (typeof v !== 'number' || !Array.isArray(t) || !Array.isArray(m) || m.length !== 7 || t.length > MAX_TOOLS) return null;
    const ts: Delivery['t'] = [];
    for (const row of t) {
      if (!Array.isArray(row)) return null;
      const [k, x, y, dir] = row;
      if ((k !== 'brazier' && k !== 'bellows' && k !== 'drum') || typeof x !== 'number' || typeof y !== 'number' || typeof dir !== 'number') return null;
      ts.push([k, x, y, dir]);
    }
    const nums: number[] = [];
    for (const n of m) {
      if (typeof n !== 'number' || !Number.isFinite(n)) return null;
      nums.push(n);
    }
    const [a = 0, b = 0, c = 0, e = 0, f = 0, g = 0, h = 0] = nums;
    return { v, t: ts, m: [a, b, c, e, f, g, h], s: said.slice(0, 60) };
  } catch {
    return null;
  }
};
export const toolsOf = (d: Delivery): Tool[] => d.t.map(([kind, x, y, dir]) => ({ kind, x, y, dir: dir >= 0 ? 1 : -1 }));

export type Verdict = { ok: true; tools: number; kinds: string; kite: boolean; says: string } | { ok: false; why: string };
/**
 * The referee. A record counts only if it could have been played: tools on whole cells the
 * courier can reach, one per cell, the courier standing on a reachable cell, the mail leaving
 * from his hand at a speed an arm can give it — and the flight, re-run here, ends in the jar.
 */
export const verify = (L: Level, d: Delivery, maxSpeed: number): Verdict => {
  if (d.v !== ENGINE) return { ok: false, why: `made under flight rules v${d.v}, this is v${ENGINE}` };
  const ts = toolsOf(d);
  const seen = new Set<string>();
  for (const t of ts) {
    if (!Number.isInteger(t.x) || !Number.isInteger(t.y) || !L.reachable(t.x, t.y)) return { ok: false, why: `a ${t.kind} stands where the courier cannot go` };
    if (seen.has(`${t.x},${t.y}`)) return { ok: false, why: 'two tools on one spot' };
    seen.add(`${t.x},${t.y}`);
  }
  const [hx, hy, vx, vy, kite, px, py] = d.m;
  if (!L.reachable(Math.floor(px), Math.floor(py - 0.5)) || Math.abs(py - Math.round(py)) > 0.01) return { ok: false, why: 'the courier is not standing anywhere he can reach' };
  if (Math.abs(hx - px) > 0.31 || Math.abs(hy - (py - 1.3)) > 0.01) return { ok: false, why: 'the mail does not leave from his hand' };
  if (Math.hypot(vx, vy) > maxSpeed + 0.01) return { ok: false, why: 'thrown harder than an arm can throw' };
  const result = fly(L, ts, { x: hx, y: hy, vx, vy }, kite === 1 ? KITE : LETTER, null);
  if (result !== 'in') return { ok: false, why: 'the mail does not reach the jar' };
  return { ok: true, tools: ts.length, kinds: [...new Set(ts.map((t) => t.kind))].sort().join('+') || 'none', kite: kite === 1, says: d.s };
};
