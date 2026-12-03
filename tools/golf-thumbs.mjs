// Scripted thumbs for Par Avion: the players tools/golf-check.mjs holds every hole against, and the
// ones that played the board's sample rounds. No browser in here, only the rules (src/game/golf.ts).
import { HZ, PLACES, armOf, fly, hand, mouths, tapSpans } from '../src/game/golf.ts';

export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const ballOf = (h, at, deg, pw) => { const arm = armOf(PLACES[h.place]); const o = hand(at); const a = (deg * Math.PI) / 180; return { x: o.x, y: o.y, vx: Math.cos(a) * arm * pw, vy: -Math.sin(a) * arm * pw }; };
export const TEE = (h) => ({ x: h.start.x, y: h.start.y, hang: false });

/**
 * The aim of someone who has never played: at the jar, as well as the dots let them. A point near the
 * mouth is picked (the further off, the wider the miss), an angle somewhere between straight at it and
 * a high lob, and the strength whose plain flight passes closest to that point, moving the way the mouth opens.
 * Returns the throw with no tap decided yet.
 */
export const naiveAim = (h, at, r) => {
  const o = hand(at); const m = mouths(h)[0];
  const d = Math.hypot(m.x - o.x, m.y - o.y); const sd = Math.max(0.6, 0.22 * d);
  const tx = m.x + gauss(r) * sd; const ty = m.y + gauss(r) * sd * 0.5;
  const side = tx >= o.x ? 1 : -1;
  let bearing = (Math.atan2(-(ty - o.y), tx - o.x) * 180) / Math.PI;
  if (side < 0) bearing = (bearing + 360) % 360;
  const lob = 8 + r() * 40;
  const deg = side > 0 ? Math.min(88, Math.max(5, bearing + lob)) : Math.max(92, Math.min(175, bearing - lob));
  let best = null;
  for (let pw = 0.15; pw <= 1.001; pw += 0.05) {
    const tr = []; fly(h, ballOf(h, at, deg, pw), tr, 0);
    let near = 1e9; let prev = o;
    for (const q of tr) { const rising = q.y < prev.y; prev = q; near = Math.min(near, Math.hypot(q.x - tx, q.y - ty) + (rising !== m.up ? 0 : 2)); }
    if (!best || near < best.near - 1e-6) best = { pw, near };
  }
  const pw = Math.min(1, Math.max(0.1, best.pw + gauss(r) * 0.05));
  return { deg, pw, ball: ballOf(h, at, deg, pw) };
};
/** The first-timer: aims roughly at the jar, and taps at a random moment of the flight (7 times in 10) or not at all. */
export const naiveThrow = (h, at, r) => {
  const aim = naiveAim(h, at, r);
  const plain = fly(h, aim.ball, null, 0);
  let tap = 0;
  if (h.tap && r() < 0.7) tap = 1 + Math.floor(r() * Math.max(1, plain.steps - 1));
  const out = tap ? fly(h, aim.ball, null, tap) : plain;
  return { ...aim, tap: out.tapped ? tap : 0, out };
};
/** A player who aims no better than the first-timer but has learned the tap: when this throw has a moment at which a tap delivers, the tap comes near the middle of it (a tenth of a second either way). */
export const timedThrow = (h, at, r, aim = naiveAim(h, at, r)) => {
  const sp = tapSpans(h, aim.ball, 6);
  let tap = 0;
  if (sp.plain.end !== 'in' && sp.spans.length) {
    const [a, b] = sp.spans.reduce((w, s) => (s[1] - s[0] > w[1] - w[0] ? s : w));
    tap = Math.max(1, Math.round((a + b) / 2 + gauss(r) * 0.1 * HZ));
  }
  const out = tap ? fly(h, aim.ball, null, tap) : sp.plain;
  return { ...aim, tap: out.tapped ? tap : 0, out };
};

/**
 * Every one-throw delivery from the tee on a grid of 4 degrees by 5 points of strength: for each throw,
 * whether it goes in untouched, and the spans of tap moments that deliver.
 */
export const aceMap = (h) => {
  const map = new Map();
  for (let deg = 0; deg <= 180; deg += 4) for (let pi = 2; pi <= 20; pi++) {
    const sp = tapSpans(h, ballOf(h, TEE(h), deg, pi * 0.05), 6);
    const widest = sp.spans.reduce((w, s) => (!w || s[1] - s[0] > w[1] - w[0] ? s : w), null);
    map.set(`${deg},${pi}`, { deg, pw: pi * 0.05, plain: sp.plain.end === 'in', span: widest, width: widest ? widest[1] - widest[0] + 6 : 0 });
  }
  return map;
};
/**
 * The ace a thumb can find: a throw whose eight neighbours on the grid (4 degrees and 5 points either way)
 * all deliver too, each with a tap window of at least `need` steps (on a hole with no tap: each goes in untouched).
 * Returns the one with the widest narrowest window.
 */
export const aceBox = (h, map, need) => {
  let best = null;
  for (const v of map.values()) {
    let least = Infinity;
    for (const dd of [-4, 0, 4]) for (const dp of [-1, 0, 1]) {
      const g = map.get(`${v.deg + dd},${Math.round(v.pw / 0.05) + dp}`);
      const w = !g ? 0 : h.tap ? g.width : g.plain ? 9999 : 0;
      least = Math.min(least, w);
    }
    if (least >= need && (!best || least > best.least)) best = { ...v, least };
  }
  return best;
};
