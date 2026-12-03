// Plays every jar of the room in the real build. Aim angle is set beforehand
// (it persists between throws); a trial is: where/when, angle, how long X is held.
const L = __ld; L.manual = true;
const ANG = []; for (let a = 10; a <= 87.5; a += 2.5) ANG.push(a);
const HOLD = []; for (let h = 2; h <= 30; h += 2) HOLD.push(h);
const put = (x, y, fedIds, t, kite) => { L.reset(); for (const f of fedIds) L.feed(f); L.giveKite(!!kite); L.setTime(t); L.player.x = x; L.player.y = y; L.step([], 6); };
const fly = (keys) => { let g = 0; while (L.flying() && g++ < 900) L.step(keys, 1); };
const ride = (jumps, stopAt) => {
  L.reset(); let guard = 0;
  while (L.player.x < 6.6 && guard++ < 400) L.step(['right'], 1);
  L.step([], 12); L.step(['interact'], 1); L.step([], 2);
  let ji = 0; guard = 0;
  while (L.player.x < stopAt && guard++ < 900) {
    if (ji < jumps.length && L.player.x >= jumps[ji][0] && L.player.onGround) { L.step(['right', 'jump'], jumps[ji][1]); ji++; }
    else L.step(['right'], 1);
    if (L.soaked() > 0) return 'soaked';
  }
  return L.player.x >= stopAt ? 'ok' : 'blocked';
};
const tally = () => ({ n: 0, hits: 0, wins: [], keys: new Set() });
const note = (T, ok, key, w) => { T.n++; if (ok) { T.hits++; T.keys.add(key); if (T.wins.length < 3) T.wins.push(w); } };
const done = (T) => ({ trials: T.n, hits: T.hits, pct: +(100 * T.hits / T.n).toFixed(2), distinctSpots: T.keys.size, wins: T.wins });
const res = {};
if (WHICH.includes('a')) for (const route of ROUTES) {
  const T = tally();
  if (ride(route, 56) !== 'ok') { res['a ' + JSON.stringify(route)] = 'route fails'; continue; }
  for (let sx = 36; sx <= 66; sx += 1) for (const a of ANG) for (const h of HOLD) {
    if (ride(route, sx) !== 'ok') continue;
    L.setAim(a); L.step(['right', 'throw'], h); L.step(['right'], 1); fly(['right']);
    note(T, L.fed().includes('a'), sx, { sx, a, h, ground: undefined });
  }
  res['a ' + JSON.stringify(route)] = done(T);
}
if (WHICH.includes('b')) { const T = tally();
  for (let x = 72; x <= 103; x += 0.5) for (const a of ANG) for (const h of HOLD) {
    put(x, 20, 'a', 0); L.setAim(a); L.step(['throw'], h); L.step([], 1); fly([]);
    note(T, L.fed().includes('b'), x, { x, a, h }); }
  res.b = done(T); }
if (WHICH.includes('c')) for (const mode of ['stand', 'run', 'runjump']) { const T = tally();
  for (const t of [0, 1.2, 2.5]) for (let run = 0; run <= 54; run += 6) for (const a of ANG) for (const h of HOLD) {
    if (mode === 'stand' && run % 12) continue;
    put(mode === 'stand' ? 106 + run / 7 : 106, 20, 'ab', t); L.setAim(a);
    const mv = mode === 'stand' ? [] : ['right'];
    if (mode !== 'stand') L.step(['right'], run);
    if (mode === 'runjump') L.step(['right', 'jump'], 4);
    L.step([...mv, 'throw'], h); L.step(mv, 1); fly([]);
    note(T, L.fed().includes('c'), run, { t, run, a, h }); }
  res['c ' + mode] = done(T); }
if (WHICH.includes('d')) for (const kite of [1, 0]) { const T = tally();
  for (const t of [0, 0.6, 1.2, 1.8, 2.4, 3.0]) for (let x = 139.5; x <= 153; x += 0.75) for (const face of ['right', 'left']) for (const a of ANG) for (const h of HOLD) {
    if (h % 4) continue;
    put(x, 20, 'abc', t, kite); L.step([face], 1); L.step([], 8); L.setAim(a);
    L.step(['throw'], h); L.step([], 1); fly([]);
    note(T, L.fed().includes('d'), x, { t, x, face, a, h }); }
  res[kite ? 'd kite' : 'd letter'] = done(T); }
return JSON.stringify(res);
