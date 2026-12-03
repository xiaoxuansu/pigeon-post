const L = __ld; L.manual = true;
const ANG = []; for (let a = 10; a <= 87.5; a += 2.5) ANG.push(a);
const HOLD = [1, 4, 8, 12, 16, 20, 24, 28];
const fly = (keys) => { let g = 0; while (L.flying() && g++ < 900) L.step(keys, 1); };
const ride = (wait) => {
  L.reset(); let guard = 0;
  while (L.player.x < 6.6 && guard++ < 400) L.step(['right'], 1);
  L.step([], 12); L.step(['interact'], 1); L.step([], 2);
  const js = [11, 22.5]; let ji = 0; guard = 0;
  while (guard++ < 900) {
    if (ji < 2 && L.player.x >= js[ji] && L.player.onGround) { L.step(['right', 'jump'], 14); ji++; }
    else L.step(['right'], 1);
    if (ji === 2 && L.player.onGround) break;
  }
  L.step(['right'], wait);
};
const rows = []; let total = 0, hits = 0;
for (const a of ANG) for (const h of HOLD) {
  let run = 0, best = 0, count = 0, first = -1;
  for (let k = 0; k <= 84; k += 1) {
    ride(k); if (L.player.x > 68) break;
    L.setAim(a); L.step(['right', 'throw'], h); L.step(['right'], 1); fly(['right']);
    total++;
    if (L.fed().includes('a')) { hits++; count++; run++; if (first < 0) first = k; if (run > best) best = run; } else run = 0;
  }
  if (count) rows.push({ a, h, frames: count, window: best, first });
}
rows.sort((x, y) => y.window - x.window);
return JSON.stringify({ pct: +(100 * hits / total).toFixed(2), settingsThatWork: rows.length, best: rows.slice(0, 5) });
