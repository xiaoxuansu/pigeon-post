// Injected into the game page before its own script (Page.addScriptToEvaluateOnNewDocument). It changes nothing in
// the game: it lets the capture kit HOLD the page's frame loop on an exact frame (so a screenshot shows the moment a
// rule saw, not one 100 ms later), and it watches the page's own test hook (__rescue.state()) to say when a thumb
// should touch. The touch itself is sent by the kit as a real touch event over CDP.
(() => {
  const raf0 = window.requestAnimationFrame.bind(window);
  const cap = {
    hold: false,
    rules: [], // { name, test: (s, cap) => boolean, delay: seconds of game time after the test first holds }
    hits: [], // names of rules that have held the page, in order
    seen: {}, // rule name -> game time it first tested true
    tap: null, // (s, cap) => boolean: a thumb should touch now
    wantTap: -1, // the letter a touch is wanted for (-1 none)
    tapped: {}, // letter -> true once a touch was asked for
    litSince: -1,
    litN: -1,
    last: null,
    frames: 0,
    raf0,
  };
  window.__cap = cap;
  const after = () => {
    cap.frames++;
    const r = window.__rescue;
    if (!r || (!cap.rules.length && !cap.tap)) return;
    let s;
    try { s = r.state(); } catch { return; }
    cap.last = s;
    if (s.n !== cap.litN) { cap.litN = s.n; cap.litSince = -1; }
    const can = s.flying && !s.tapped && s.canHelp && s.lit >= 0 && s.open[s.lit] === '1';
    if (can && cap.litSince < 0) cap.litSince = s.time;
    if (!can) cap.litSince = -1;
    if (cap.tap && cap.wantTap < 0 && s.flying && !s.tapped && !cap.tapped[`${s.phase === 'attract' ? 'a' : 'p'}${s.n}`]) {
      let go = false;
      try { go = cap.tap(s, cap); } catch { go = false; }
      // the frame is held until the kit's touch has landed: the touch then acts on exactly this frame, however slow
      // the round trip over CDP is (the hold is a few tens of milliseconds of wall time; the game's clock does not run)
      if (go) { cap.wantTap = s.n; cap.tapped[`${s.phase === 'attract' ? 'a' : 'p'}${s.n}`] = true; cap.hold = true; cap.tapHold = true; return; }
    }
    for (const rule of cap.rules) {
      if (rule.done) continue;
      let ok = false;
      try { ok = rule.test(s, cap); } catch { ok = false; }
      if (ok && cap.seen[rule.name] === undefined) cap.seen[rule.name] = s.time;
      if (cap.seen[rule.name] !== undefined && s.time - cap.seen[rule.name] >= (rule.delay ?? 0)) {
        rule.done = true;
        cap.hold = true;
        cap.hits.push(rule.name);
        return;
      }
    }
  };
  window.requestAnimationFrame = (cb) => {
    const run = (t) => {
      if (cap.hold) { raf0(run); return; }
      cb(t);
      after();
    };
    return raf0(run);
  };
  // what the kit polls: one small object
  cap.peek = () => ({ hold: cap.hold, hits: cap.hits.slice(), wantTap: cap.wantTap, s: cap.last ? { phase: cap.last.phase, n: cap.last.n, world: cap.last.world, flying: cap.last.flying, tapped: cap.last.tapped, marks: cap.last.marks, card: cap.last.card, time: cap.last.time, points: cap.last.points } : null });
  cap.reset = () => { cap.last = null; cap.tapHold = false; cap.rules = []; cap.hits = []; cap.seen = {}; cap.tap = null; cap.wantTap = -1; cap.tapped = {}; cap.hold = false; };
})();
