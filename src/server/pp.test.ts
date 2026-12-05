// The post office under test: the routes of ./routes/pp.ts over a fake Redis (./core/fakeKv.ts).
//   npm run test:unit
// Node runs these files as they are (types stripped), and the game's modules import each other without
// file extensions, so the first thing here teaches Node's resolver to try ".ts"; the modules under test
// are then imported after it.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve: (specifier, context, nextResolve) => {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.')) return nextResolve(`${specifier}.ts`, context);
      throw error;
    }
  },
});

const { judge } = await import('../game/rescue');
const { RULES, START, DAY_MS, boardScore, pack, rank, replay, seedOf, worldOfDay } = await import('../game/rescueRecord');
const { THUMBS, playSample } = await import('../game/rescueSamples');
const { fakeKv } = await import('./core/fakeKv');
const { BODY_MAX, BOARD_ROWS, FLAIRS, KEYS, LIMITS, cleanLine, flairOf } = await import('./core/pp');
const { LOCK_SECONDS, ensureDailyPost, titleOf } = await import('./core/daily');
const { ppRoutes } = await import('./routes/pp');
const { GUARDIAN_AT, LOST_MAPS, LOST_MOST, LOST_OFFICE, LOST_TRIES, guardianLine, lostOf, offerLines, saveFlight, strangerLines } = await import('../game/rescueCommunity');
type DayRound = import('../game/rescueRecord').DayRound;
type Player = import('./core/pp').Player;
type BoardWire = import('../proto/rescue/store').BoardWire;
type RoundWire = import('../proto/rescue/store').RoundWire;
type TodayWire = import('../proto/rescue/store').TodayWire;
type LineWire = import('../proto/rescue/store').LineWire;
type CommentWire = import('../proto/rescue/store').CommentWire;
type FlairWire = import('../proto/rescue/store').FlairWire;
type LostWire = import('../game/rescueCommunity').LostWire;
type LostOffer = import('../game/rescueCommunity').LostOffer;
type RescueWire = import('../game/rescueCommunity').RescueWire;

/* ---------- a post office on a desk ---------- */

const ANN: Player = { id: 't2_ann', name: 'ann' };
const BOB: Player = { id: 't2_bob', name: 'bob' };
const CAT: Player = { id: 't2_cat', name: 'cat' };
/** noon on day `d` of the route */
const noon = (d: number): number => START + d * DAY_MS + DAY_MS / 2;

const office = (day = 5, lostOffice?: boolean) => {
  const kv = fakeKv();
  const state: { now: number; who: Player | null; postId: string | undefined; refuse: boolean } = { now: noon(day), who: ANN, postId: 't3_today', refuse: false };
  const comments: { postId: string; text: string; as: string }[] = [];
  const flairs: { name: string; text: string }[] = [];
  /** `fixed`: the routes as one player sees them, whoever `state.who` is (for two players calling at the same moment) */
  const routes = (fixed?: Player) => ppRoutes({
    kv,
    now: () => state.now,
    player: () => Promise.resolve(fixed ?? state.who),
    postId: () => state.postId,
    commentAs: (postId, text) => {
      if (state.refuse) return Promise.reject(new Error('refused'));
      comments.push({ postId, text, as: state.who ? state.who.name : '' });
      return Promise.resolve();
    },
    flairAs: (name, text) => {
      if (state.refuse) return Promise.reject(new Error('refused'));
      flairs.push({ name, text });
      return Promise.resolve();
    },
    ...(lostOffice === undefined ? {} : { lostOffice }),
  });
  const app = routes();
  /** a POST as `who`, on routes of their own */
  const postAs = async <T>(who: Player, path: string, raw: string): Promise<{ status: number; body: T }> => {
    const res = await routes(who).request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw });
    const body: T = await res.json();
    return { status: res.status, body };
  };
  /** a new 20-second window, so the rate limit is not what a test is about unless it says so */
  const wait = (seconds = 21) => {
    state.now += seconds * 1000;
  };
  const get = async <T>(path: string): Promise<{ status: number; body: T }> => {
    const res = await app.request(path);
    const body: T = await res.json();
    return { status: res.status, body };
  };
  const post = async <T>(path: string, raw: string): Promise<{ status: number; body: T }> => {
    const res = await app.request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw });
    const body: T = await res.json();
    return { status: res.status, body };
  };
  const send = async (who: Player, round: DayRound) => {
    state.who = who;
    wait();
    return post<RoundWire>('/round', pack(round));
  };
  return { kv, state, comments, flairs, wait, get, post, send, postAs };
};

/** a legal round of a day played by scripted thumb k (0 is the sharpest); they differ in score */
const sample = (day: number, k: number): DayRound => {
  const s = playSample(day, k);
  assert.ok(s, `thumb ${k} has a round on day ${day}`);
  return s.round;
};
const untapped = (day: number): DayRound => ({ v: RULES, day, world: worldOfDay(day), taps: Array.from({ length: 10 }, () => -1), says: '' });
/** every sample round of a day, best first by the referee */
const ranked = (day: number): DayRound[] => THUMBS.map((_, k) => sample(day, k)).sort((a, b) => rank(replay(a), replay(b)));

/* ---------- the referee ---------- */

await test('the referee: the server scores a round itself, from the taps alone, exactly as judge() does', async () => {
  const o = office(5);
  const round = ranked(5)[0];
  assert.ok(round);
  const mine = judge({ world: round.world, taps: round.taps, seed: seedOf(round.day) });
  assert.ok(mine.points > 0, 'the round under test scores something');
  const saved = await o.send(ANN, round);
  assert.equal(saved.status, 200);
  assert.equal(saved.body.ok, true);
  assert.equal(saved.body.counted, true);
  assert.equal(saved.body.profile.days['5']?.points, mine.points);
  assert.equal(saved.body.profile.maps[round.world]?.points, mine.points);
  const board = await o.get<BoardWire>('/board/5');
  assert.equal(board.body.rows.length, 1);
  assert.deepEqual(board.body.rows[0]?.t.score, mine);
  assert.equal(board.body.rows[0]?.who, 'ann');
});

await test('the referee: a score sent by a client is never read', async () => {
  const o = office(5);
  o.wait();
  // a client that adds numbers of its own to the body: they are not part of a round, so they change nothing
  const raw = JSON.stringify([RULES, 5, worldOfDay(5), untapped(5).taps, '', { points: 999999, delivered: 10, postmarks: 3, gold: true }]);
  const saved = await o.post<RoundWire>('/round', raw);
  assert.equal(saved.status, 200);
  assert.equal(saved.body.profile.days['5']?.points, 0);
  assert.equal(saved.body.profile.days['5']?.delivered, 0);
  const board = await o.get<BoardWire>('/board/5');
  assert.equal(board.body.rows[0]?.t.score.points, 0);
  // and an object that only looks like a result is not a round at all
  o.wait();
  const fake = await o.post<RoundWire>('/round', JSON.stringify({ day: 5, points: 999999 }));
  assert.equal(fake.status, 400);
  assert.equal(fake.body.ok, false);
});

await test('the referee refuses what the rules could not have produced', async () => {
  const o = office(5);
  const good = sample(5, 0);
  const cases: [string, DayRound][] = [
    ['other rules', { ...good, v: RULES + 1 }],
    ['the wrong map for the day', { ...good, world: worldOfDay(6) }],
    ['nine taps', { ...good, taps: good.taps.slice(0, 9) }],
    ['half a step', { ...good, taps: good.taps.map((t, i) => (i === 3 ? 40.5 : t)) }],
    ['a tap out of range', { ...good, taps: good.taps.map((t, i) => (i === 3 ? 99999 : t)) }],
    ['a day that has not come', { ...sample(6, 0) }],
    ['a day before the start', { ...good, day: -1 }],
  ];
  for (const [name, round] of cases) {
    const r = await o.send(ANN, round);
    assert.equal(r.status, 400, name);
    assert.equal(r.body.ok, false, name);
    assert.ok(r.body.why.length > 0, name);
  }
  assert.equal(await o.kv.zCard(KEYS.board(5)), 0, 'nothing reached the board');
  assert.equal(await o.kv.zCard(KEYS.board(6)), 0);
  assert.deepEqual(await o.kv.hGetAll(KEYS.totals(5)), {});
});

await test('signed out: the round is played but not kept', async () => {
  const o = office(5);
  o.state.who = null;
  const r = await o.post<RoundWire>('/round', pack(sample(5, 0)));
  assert.equal(r.status, 401);
  assert.equal(r.body.ok, false);
  const today = await o.get<TodayWire>('/today');
  assert.equal(today.status, 200);
  assert.equal(today.body.signedIn, false);
  assert.equal(today.body.name, '');
  // nothing of the visitor is kept: the only thing written is the day's frozen map and seed
  assert.deepEqual(o.kv.keys().filter((k) => !k.startsWith('pp:rl:')), [KEYS.cal]);
});

/* ---------- once a day ---------- */

await test('one row per player per day: the best round is the row, every other round is practice', async () => {
  const o = office(5);
  const [best, , mid, , worst] = ranked(5);
  assert.ok(best && mid && worst);
  assert.ok(rank(replay(best), replay(mid)) < 0 && rank(replay(mid), replay(worst)) < 0, 'three rounds that really differ');

  const a = await o.send(ANN, mid);
  assert.equal(a.body.counted, true, 'the first round of the day makes the row');
  assert.equal(a.body.crowd.players, 1);

  const b = await o.send(ANN, worst);
  assert.equal(b.body.ok, true);
  assert.equal(b.body.counted, false, 'a worse round is practice');
  let board = await o.get<BoardWire>('/board/5');
  assert.equal(board.body.rows.length, 1);
  assert.equal(board.body.rows[0]?.t.score.points, replay(mid).score.points);

  const c = await o.send(ANN, best);
  assert.equal(c.body.counted, true, 'a better round replaces the row');
  board = await o.get<BoardWire>('/board/5');
  assert.equal(board.body.rows.length, 1, 'still one row');
  assert.equal(board.body.rows[0]?.t.score.points, replay(best).score.points);
  assert.equal(await o.kv.zCard(KEYS.board(5)), 1);

  // practice still counts where it should: the day's totals and the album, never a second row
  const delivered = [mid, worst, best].reduce((n, r) => n + replay(r).score.delivered, 0);
  assert.equal(board.body.crowd.players, 1);
  assert.equal(board.body.crowd.rounds, 3);
  assert.equal(board.body.crowd.letters, delivered);
  assert.equal(board.body.crowd.firsts, 1, "only the FIRST round feeds the day's letter-by-letter count");
  assert.deepEqual(board.body.crowd.firstIn, replay(mid).marks.map((m) => (m === 'miss' ? 0 : 1)));
  assert.equal(c.body.profile.maps[best.world]?.rounds, 3);
});

await test('the streak counts only rounds finished on their own day', async () => {
  const o = office(4);
  let r = await o.send(ANN, untapped(4));
  assert.equal(r.body.profile.streak, 1);
  o.state.now = noon(5);
  r = await o.send(ANN, untapped(5));
  assert.equal(r.body.profile.streak, 2);
  o.state.now = noon(7); // day 6 was skipped
  // an archive round on day 6, played on day 7: on that day's board, not in the calendar
  r = await o.send(ANN, untapped(6));
  assert.equal(r.body.ok, true);
  assert.equal(r.body.counted, true);
  assert.equal(r.body.profile.days['6'], undefined);
  assert.equal(r.body.profile.streak, 0, 'the run ended when day 6 was missed');
  assert.equal(r.body.profile.longest, 2);
  r = await o.send(ANN, untapped(7));
  assert.equal(r.body.profile.streak, 1);
  const today = await o.get<TodayWire>('/today');
  assert.equal(today.body.day, 7);
  assert.equal(today.body.world, worldOfDay(7));
  assert.equal(today.body.seed, seedOf(7));
  assert.equal(today.body.name, 'ann');
  assert.equal(today.body.profile.streak, 1);
  assert.deepEqual(Object.keys(today.body.profile.days).sort(), ['4', '5', '7']);
});

await test('a first stamp and a new best are told once', async () => {
  const o = office(5);
  const [best] = ranked(5);
  assert.ok(best);
  assert.ok(replay(best).score.postmarks >= 1, 'the best sample earns the stamp');
  const a = await o.send(ANN, best);
  assert.equal(a.body.firstStamp, true);
  assert.equal(a.body.newBest, true);
  assert.equal(a.body.profile.maps[best.world]?.day, 5);
  const b = await o.send(ANN, best);
  assert.equal(b.body.firstStamp, false);
  assert.equal(b.body.newBest, false);
  assert.equal(b.body.counted, false, 'the same round again is not better');
});

/* ---------- the board ---------- */

await test('the board: points, then perfects, then the earlier taps; the caller sees their place; nobody sees taps', async () => {
  const o = office(5);
  const rounds = ranked(5);
  const people: Player[] = [CAT, ANN, BOB, { id: 't2_dan', name: 'dan' }, { id: 't2_eve', name: 'eve' }];
  // sent in an order that is not the board's
  const order = [3, 0, 4, 1, 2];
  for (const k of order) {
    const who = people[k];
    const round = rounds[k];
    assert.ok(who && round);
    await o.send(who, round);
  }
  o.state.who = BOB;
  const board = await o.get<BoardWire>('/board/5');
  assert.deepEqual(board.body.rows.map((r) => r.who), ['cat', 'ann', 'bob', 'dan', 'eve']);
  for (let i = 1; i < board.body.rows.length; i++) {
    const a = board.body.rows[i - 1];
    const b = board.body.rows[i];
    assert.ok(a && b && rank(a.t, b.t) <= 0, `row ${i} is not above row ${i + 1}`);
  }
  assert.equal(board.body.crowd.players, 5);
  assert.equal(board.body.crowd.rank, 3, "bob's place");
  assert.equal(board.body.crowd.letters, rounds.reduce((n, r) => n + replay(r).score.delivered, 0));
  for (const row of board.body.rows) {
    assert.equal(row.mine, row.who === 'bob');
    assert.deepEqual(row.taps, row.mine ? rounds[2]?.taps : [], 'only the caller gets taps back, and only their own');
    assert.ok(!row.id.includes('t2_'), 'no user ids on the wire');
  }
  // the sorted set's own order is the referee's order
  const z = await o.kv.zRange(KEYS.board(5), 0, -1, { reverse: true, by: 'rank' });
  assert.deepEqual(z.map((m) => m.member), people.map((p) => p.id));
  assert.deepEqual(z.map((m) => m.score), rounds.map((r) => boardScore(replay(r))));
  // signed out: the same board, no row marked, no place
  o.state.who = null;
  const anon = await o.get<BoardWire>('/board/5');
  assert.equal(anon.body.rows.length, 5);
  assert.equal(anon.body.rows.some((r) => r.mine), false);
  assert.equal(anon.body.crowd.rank, 0);
  assert.equal((await o.get<unknown>('/board/6')).status, 404, 'no board for a day that has not come');
  assert.equal((await o.get<unknown>('/board/x')).status, 404);
});

await test(`the board answers with ${BOARD_ROWS} rows, and the caller's own row however far down`, async () => {
  const o = office(5);
  const [best, , , , worst] = ranked(5);
  assert.ok(best && worst);
  // sixty players with the best round, written straight into the fake Redis the way the route stores them
  const t = replay(best);
  for (let i = 0; i < 60; i++) {
    const id = `t2_p${`${i}`.padStart(2, '0')}`;
    await o.kv.hSet(KEYS.rounds(5), { [id]: pack(best) });
    await o.kv.zAdd(KEYS.board(5), { member: id, score: boardScore(t) });
    await o.kv.hSet(KEYS.names, { [id]: `p${i}` });
  }
  await o.send(ANN, worst);
  const board = await o.get<BoardWire>('/board/5');
  assert.equal(board.body.rows.length, BOARD_ROWS + 1);
  assert.equal(board.body.rows.filter((r) => r.mine).length, 1);
  assert.equal(board.body.rows[BOARD_ROWS]?.who, 'ann');
  assert.equal(board.body.crowd.players, 61);
  assert.equal(board.body.crowd.rank, 61);
});

await test('today tells who else is here, and yesterday\'s best line', async () => {
  const o = office(4);
  const y = ranked(4);
  assert.ok(y[0] && y[1]);
  await o.send(BOB, y[0]);
  await o.send(CAT, y[1]);
  o.state.who = CAT;
  await o.post<LineWire>('/line', JSON.stringify({ day: 4, says: 'the tide owes me one' }));
  o.state.now = noon(5);
  await o.send(BOB, untapped(5));
  o.state.who = ANN;
  const today = await o.get<TodayWire>('/today');
  assert.equal(today.body.day, 5);
  assert.equal(today.body.crowd.players, 1);
  assert.equal(today.body.crowd.rounds, 1);
  assert.equal(today.body.crowd.rank, 0);
  // bob was first yesterday but wrote nothing: the line is the best-placed one that exists
  assert.deepEqual(today.body.yesterday, { who: 'cat', says: 'the tide owes me one', points: replay(y[1]).score.points });
  assert.equal(today.body.postDay, -1, 'a post the daily job did not make has no day of its own');
  await o.kv.set(KEYS.post('t3_today'), '3');
  assert.equal((await o.get<TodayWire>('/today')).body.postDay, 3);
});

/* ---------- the line on the letter ---------- */

await test('the line: plain text, sixty characters, only on a letter that was delivered to the board', async () => {
  assert.equal(cleanLine('  hello\n\tworld  '), 'hello world');
  assert.equal(cleanLine('a\u0000b​c‮d'), 'a b c d');
  assert.equal(cleanLine('<b>bold</b> <script>'), 'b bold /b script');
  assert.equal(cleanLine('see https://example.com/x and www.example.org now'), 'see and now');
  assert.equal(Array.from(cleanLine('x'.repeat(200))).length, 60);
  assert.equal(Array.from(cleanLine('😀'.repeat(100))).length, 60, 'counted in characters, never cut through one');
  assert.equal(cleanLine('\u0000\n'), '');

  const o = office(5);
  o.state.who = ANN;
  const early = await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: 'hello' }));
  assert.equal(early.status, 400, 'no round, no line');
  await o.send(ANN, untapped(5));
  const ok = await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: '  [click](https://x.y) <i>me</i>\n**now**  ' }));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.says, '[click]( i me /i **now**');
  const board = await o.get<BoardWire>('/board/5');
  assert.equal(board.body.rows[0]?.says, ok.body.says);
  const long = await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: 'y'.repeat(241) }));
  assert.equal(long.status, 413);
  const huge = await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: 'y'.repeat(BODY_MAX) }));
  assert.equal(huge.status, 413);
  o.wait(61);
  for (const bad of ['{"day":5}', '{"day":"5","says":"x"}', '{"day":5.5,"says":"x"}', '{"day":99,"says":"x"}', 'nonsense']) {
    assert.equal((await o.post<LineWire>('/line', bad)).status, 400, bad);
  }
  // lines have their own limit: six a minute
  o.wait(61);
  for (let i = 0; i < LIMITS.line[1]; i++) assert.equal((await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: `line ${i}` }))).status, 200);
  assert.equal((await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: 'one too many' }))).status, 429);
  o.wait(61);
  const gone = await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: '   ' }));
  assert.equal(gone.status, 200);
  assert.equal((await o.get<BoardWire>('/board/5')).body.rows[0]?.says, '', 'an empty line takes it off');
});

/* ---------- the limits ---------- */

await test('limits: a body that is too big is not read as a round', async () => {
  const o = office(5);
  const fat = JSON.stringify([RULES, 5, worldOfDay(5), untapped(5).taps, 'x'.repeat(BODY_MAX)]);
  const r = await o.post<RoundWire>('/round', fat);
  assert.equal(r.status, 413);
  assert.equal(r.body.ok, false);
  assert.equal((await o.post<RoundWire>('/round', '[1,2')).status, 400);
  assert.equal(o.kv.keys().length, 0, 'nothing was touched, not even a counter');
});

await test('limits: rounds faster than anyone can play are turned away, per player', async () => {
  const o = office(5);
  o.state.who = ANN;
  const [, most] = LIMITS.round;
  for (let i = 0; i < most; i++) assert.equal((await o.post<RoundWire>('/round', pack(untapped(5)))).status, 200, `round ${i + 1}`);
  const over = await o.post<RoundWire>('/round', pack(sample(5, 0)));
  assert.equal(over.status, 429);
  assert.equal(over.body.ok, false);
  assert.equal((await o.get<BoardWire>('/board/5')).body.rows[0]?.t.score.points, 0, 'the refused round did not score');
  // somebody else is not held up by ann
  o.state.who = BOB;
  assert.equal((await o.post<RoundWire>('/round', pack(untapped(5)))).status, 200);
  // and ann may play again in the next window
  o.state.who = ANN;
  o.wait();
  assert.equal((await o.post<RoundWire>('/round', pack(untapped(5)))).status, 200);
  // every counter was given a life, so none stays for ever
  for (const k of o.kv.keys().filter((key) => key.startsWith('pp:rl:'))) assert.ok((o.kv.expires.get(k) ?? 0) > 0, k);
});

await test('limits: a whole day has a ceiling too', async () => {
  const o = office(5);
  o.state.who = ANN;
  const [seconds, most] = LIMITS.roundDay;
  await o.kv.set(KEYS.limit('roundDay', ANN.id, Math.floor(o.state.now / (seconds * 1000))), `${most}`);
  assert.equal((await o.post<RoundWire>('/round', pack(untapped(5)))).status, 429);
});

/* ---------- the comment ---------- */

await test('the comment: written by the server from the stored round, in the player\'s name, once a day, only when asked', async () => {
  const o = office(5);
  const [best] = ranked(5);
  assert.ok(best);
  o.state.who = ANN;
  assert.equal((await o.post<CommentWire>('/comment', JSON.stringify({ day: 5 }))).status, 400, 'no round, no comment');
  await o.send(ANN, best);
  await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: 'for *my* mother' }));
  assert.equal(o.comments.length, 0, 'saving a round and writing a line never post anything');
  await o.kv.set(KEYS.day(5), 't3_dayfive');
  // whatever else the client puts in the request is not the text
  const done = await o.post<CommentWire>('/comment', JSON.stringify({ day: 5, text: 'I scored 999999', points: 999999 }));
  assert.equal(done.body.state, 'posted');
  assert.equal(o.comments.length, 1);
  const c = o.comments[0];
  assert.ok(c);
  assert.equal(c.postId, 't3_dayfive', "under the day's own post");
  assert.equal(c.as, 'ann');
  assert.ok(c.text.startsWith('Pigeon Post #6'));
  assert.ok(c.text.includes(`${replay(best).score.points} points`));
  assert.ok(c.text.includes('“for \\*my\\* mother”'), 'the line is in it, with its markdown defused');
  assert.ok(!c.text.includes('999999'));
  const again = await o.post<CommentWire>('/comment', JSON.stringify({ day: 5 }));
  assert.equal(again.body.state, 'already');
  assert.equal(o.comments.length, 1, 'once a day');

  // Reddit says no: nothing is marked as posted, and the player can try again
  o.state.who = BOB;
  await o.send(BOB, best);
  o.state.refuse = true;
  assert.equal((await o.post<CommentWire>('/comment', JSON.stringify({ day: 5 }))).body.state, 'failed');
  o.state.refuse = false;
  assert.equal((await o.post<CommentWire>('/comment', JSON.stringify({ day: 5 }))).body.state, 'posted');
  assert.equal(o.comments.length, 2);
  o.state.who = null;
  assert.equal((await o.post<CommentWire>('/comment', JSON.stringify({ day: 5 }))).status, 401);
});

/* ---------- the daily post ---------- */

await test('the daily post: one per day, whoever asks and however often', async () => {
  const kv = fakeKv();
  const made: string[] = [];
  const submit = (title: string) => {
    made.push(title);
    return Promise.resolve(`t3_post${made.length}`);
  };
  const first = await ensureDailyPost(kv, noon(3), submit);
  assert.deepEqual(first, { id: 't3_post1', day: 3, made: true });
  assert.equal(made[0], titleOf(3));
  assert.ok(titleOf(3).startsWith('Pigeon Post · Day 4 · '));
  const second = await ensureDailyPost(kv, noon(3) + 1000, submit);
  assert.deepEqual(second, { id: 't3_post1', day: 3, made: false });
  assert.equal(made.length, 1);
  assert.equal(await kv.get(KEYS.post('t3_post1')), '3');
  // the scheduler and a moderator in the same instant: one post
  const both = await Promise.all([ensureDailyPost(kv, noon(4), submit), ensureDailyPost(kv, noon(4), submit)]);
  assert.equal(made.length, 2);
  assert.equal(both.filter((b) => b.made).length, 1);
  // the next day gets its own
  const next = await ensureDailyPost(kv, noon(5), submit);
  assert.equal(next.made, true);
  assert.equal(made.length, 3);
  // Reddit fails once: nothing is recorded, and the next call makes the post
  const failing = () => Promise.reject(new Error('down'));
  await assert.rejects(ensureDailyPost(kv, noon(6), failing));
  assert.equal(await kv.get(KEYS.day(6)), undefined);
  const retry = await ensureDailyPost(kv, noon(6), submit);
  assert.equal(retry.made, true);
  assert.ok(LOCK_SECONDS > 0 && (kv.expires.get('pp:daylock:6') ?? 0) === LOCK_SECONDS, 'a half-made post does not block the day for ever');
});

/* ---------- the community layer: guards first ---------- */

const { WORLDS: ALL_WORLDS } = await import('../game/rescue');
const { GOALS, QUESTIONS, calendarOf, cardOf, flyAs, goalOf, officeFill, officeLines, officeOf, questionComment, questionOf, replayAs, shareCard, stageGoal, stageOf, weekOf } = await import('../game/rescueCommunity');
const { frozenDay, outOf, removeLine } = await import('./core/pp');
const { fitWords } = await import('./core/words');
const { ensureQuestion } = await import('./core/daily');
type Replayed = import('../game/rescueRecord').Replayed;
type WorldId = import('../game/rescue').WorldId;
const otherWorld = (w: WorldId): WorldId => (w === 'earth' ? 'moon' : 'earth');
/** a round of ten untapped letters on any map and seed */
const still = (day: number, world: WorldId): DayRound => ({ v: RULES, day, world, taps: Array.from({ length: 10 }, () => -1), says: '' });

await test('frozen days: the hand-in referee is the referee (same answers as replay on every map and thumb)', () => {
  let rounds = 0;
  for (let day = 0; day < 8; day++) {
    for (let k = 0; k < THUMBS.length; k++) {
      const r = sample(day, k);
      const c = calendarOf(day);
      assert.deepEqual(flyAs(r, c.world, c.seed), replay(r), `day ${day} thumb ${k}`);
      assert.deepEqual(replayAs(r, c), replay(r));
      rounds++;
    }
    assert.deepEqual(flyAs(untapped(day), calendarOf(day).world, calendarOf(day).seed), replay(untapped(day)));
  }
  assert.ok(rounds >= 16);
  const good = sample(5, 0);
  const c = calendarOf(5);
  // the same refusals as the referee's
  assert.equal(flyAs({ ...good, v: RULES + 1 }, c.world, c.seed).legal, false);
  assert.equal(flyAs({ ...good, taps: good.taps.slice(0, 9) }, c.world, c.seed).legal, false);
  assert.equal(flyAs({ ...good, taps: good.taps.map((t, i) => (i === 3 ? 40.5 : t)) }, c.world, c.seed).legal, false);
  assert.equal(flyAs(good, otherWorld(c.world), c.seed).why, 'not the map of that day');
});

await test('frozen days: a day keeps the map and seed it was first served with, and every earlier day is frozen with it', async () => {
  const o = office(5);
  const today = await o.get<TodayWire>('/today');
  assert.equal(today.body.world, worldOfDay(5));
  assert.equal(today.body.seed, seedOf(5));
  const cal = await o.kv.hGetAll(KEYS.cal);
  assert.deepEqual(Object.keys(cal).sort(), ['0', '1', '2', '3', '4', '5'], 'serving day 5 froze days 0 to 5');
  for (const [d, v] of Object.entries(cal)) assert.equal(v, `${worldOfDay(Number(d))}:${seedOf(Number(d))}`);
  // a second serve changes nothing, and writes nothing
  const sets = o.kv.calls.hSetNX ?? 0;
  await o.get<TodayWire>('/today');
  assert.equal(o.kv.calls.hSetNX ?? 0, sets);
  // the next day freezes only itself
  o.state.now = noon(6);
  await o.get<TodayWire>('/today');
  assert.equal((o.kv.calls.hSetNX ?? 0) - sets, 2, 'day 6 is written, day 5 is found frozen, and it stops there');
  // a day that has not come is never frozen by a round sent for it
  await o.send(ANN, sample(7, 0));
  assert.equal((await o.kv.hGetAll(KEYS.cal))['7'], undefined);
});

await test('frozen days: when the map order changes later, old rows stay and the day still plays the map it had', async () => {
  // THE CALENDAR MOVED: day 5 was served (frozen) with another map and seed than today's code gives it
  const o = office(5);
  const was = otherWorld(worldOfDay(5));
  const seed = seedOf(5) + 7;
  await o.kv.hSet(KEYS.cal, { '5': `${was}:${seed}` });
  const today = await o.get<TodayWire>('/today');
  assert.equal(today.body.world, was, 'today is the frozen map');
  assert.equal(today.body.seed, seed);
  assert.deepEqual(today.body.question, questionOf(was));
  // a round on the frozen map is refereed with the frozen seed
  const mine = still(5, was);
  const a = await o.send(ANN, mine);
  assert.equal(a.status, 200);
  assert.deepEqual(a.body.profile.days['5']?.points, flyAs(mine, was, seed).score.points);
  // the map the code's calendar now names for that day is refused, with the reason
  const b = await o.send(BOB, untapped(5));
  assert.equal(b.status, 400);
  assert.equal(b.body.why, 'not the map of that day');
  const board = await o.get<BoardWire>('/board/5');
  assert.equal(board.body.world, was);
  assert.equal(board.body.rows.length, 1);
  assert.deepEqual(board.body.rows[0]?.t, flyAs(mine, was, seed));
});

await test('frozen days: rows stored before outcomes were kept are still shown, on the map they were accepted on', async () => {
  // a row as version 0.0.4 wrote it: the round and the board score, no outcome, and the day never frozen
  const o = office(6);
  const old = sample(5, 0);
  const t = replay(old);
  await o.kv.hSet(KEYS.rounds(5), { [BOB.id]: pack(old) });
  await o.kv.zAdd(KEYS.board(5), { member: BOB.id, score: boardScore(t) });
  await o.kv.hSet(KEYS.names, { [BOB.id]: 'bob' });
  let board = await o.get<BoardWire>('/board/5');
  assert.equal(board.body.rows.length, 1);
  assert.deepEqual(board.body.rows[0]?.t, t);
  // reading it wrote its outcome down, so it is flown once
  assert.deepEqual(outOf(JSON.parse((await o.kv.hGet(KEYS.outs(5), BOB.id)) ?? 'null')), t);
  // the same old row on a day whose frozen map is now ANOTHER one (frozen only after the order changed): kept, not dropped
  const p = office(6);
  await p.kv.hSet(KEYS.cal, { '5': `${otherWorld(old.world)}:${seedOf(5)}` });
  await p.kv.hSet(KEYS.rounds(5), { [BOB.id]: pack(old) });
  await p.kv.zAdd(KEYS.board(5), { member: BOB.id, score: boardScore(t) });
  board = await p.get<BoardWire>('/board/5');
  assert.equal(board.body.rows.length, 1);
  assert.deepEqual(board.body.rows[0]?.t, t);
});

await test('a rules bump does not erase a board: the outcome is stored beside the round and the board is read from it', async () => {
  const o = office(5);
  const [best, second] = ranked(5);
  assert.ok(best && second);
  await o.send(ANN, best);
  await o.send(BOB, second);
  assert.deepEqual(outOf(JSON.parse((await o.kv.hGet(KEYS.outs(5), ANN.id)) ?? 'null')), replay(best));
  // THE RULES MOVED ON: the stored rounds now carry a version the referee will not fly
  await o.kv.hSet(KEYS.rounds(5), { [ANN.id]: pack({ ...best, v: RULES - 1 }), [BOB.id]: pack({ ...second, v: RULES - 1 }) });
  assert.equal(replay({ ...best, v: RULES - 1 }).legal, false, 'the referee really refuses the old round');
  o.state.who = ANN;
  const board = await o.get<BoardWire>('/board/5');
  assert.deepEqual(board.body.rows.map((r) => r.who), ['ann', 'bob']);
  assert.deepEqual(board.body.rows[0]?.t, replay(best));
  assert.deepEqual(board.body.rows[1]?.t, replay(second));
  // a worse round under the new rules is still only practice against the stored row
  const again = await o.send(ANN, untapped(5));
  assert.equal(again.body.counted, false);
  // and the comment can still be written from it
  const c = await o.post<CommentWire>('/comment', JSON.stringify({ day: 5 }));
  assert.equal(c.body.state, 'posted');
  assert.ok(o.comments[0]?.text.includes(`${replay(best).score.points} points`));
  // an outcome that is not one is not believed
  for (const bad of [null, {}, { score: {}, marks: [], lost: [] }, { ...replay(best), marks: ['won'] }, { ...replay(best), lost: replay(best).lost.slice(1) }]) assert.equal(outOf(bad), null);
});

/* ---------- the Global Post Office ---------- */

await test('the post office: goals in stages 10 / 25 / 50 / 100 / 200 / 400 and on', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(stageGoal), [10, 25, 50, 100, 200, 400, 800, 1600]);
  assert.deepEqual(stageOf(0), { stage: 0, stageFrom: 0, stageTo: 10 });
  assert.deepEqual(stageOf(7), { stage: 0, stageFrom: 0, stageTo: 10 });
  assert.deepEqual(stageOf(10), { stage: 1, stageFrom: 10, stageTo: 25 });
  assert.deepEqual(stageOf(37), { stage: 2, stageFrom: 25, stageTo: 50 });
  assert.deepEqual(stageOf(400), { stage: 6, stageFrom: 400, stageTo: 800 });
  assert.deepEqual(stageOf(-3), { stage: 0, stageFrom: 0, stageTo: 10 });
  assert.equal(officeFill(officeOf(37, 5, 8, { letters: 0, couriers: 0 })), 12 / 25);
  // every map has a goal and a question, and a map that is not built yet gets the generic ones
  for (const id of Object.keys(ALL_WORLDS)) {
    assert.ok(GOALS[id], `goal for ${id}`);
    assert.ok(QUESTIONS[id], `question for ${id}`);
    assert.ok(Array.from(questionOf(id).prompt).length <= 40, `${id}: the prompt fits the line`);
  }
  assert.equal(goalOf('earth').title, "LIGHT UP CHANG'AN");
  assert.equal(goalOf('a-map-not-built').title, 'FILL THE POST OFFICE');
  assert.ok(questionOf('a-map-not-built').ask.endsWith('?'));
});

await test('the post office: nobody yet is its own state, and the rows of type say only what is true', () => {
  const empty = officeOf(0, 0, 0, { letters: 61, couriers: 9 });
  assert.deepEqual(officeLines('earth', empty), { title: 'BE THE FIRST COURIER TODAY', count: '', next: '', yours: '', crossed: '', yesterday: 'YESTERDAY: 61 LETTERS BY 9 COURIERS' });
  assert.equal(officeLines('earth', officeOf(0, 0, 0, { letters: 0, couriers: 0 })).yesterday, '');
  const o = officeOf(45, 5, 8, { letters: 1, couriers: 1 });
  assert.deepEqual(officeLines('earth', o), {
    title: "LIGHT UP CHANG'AN",
    count: '45 LETTERS · 5 COURIERS',
    next: '5 MORE LIGHT THE NEXT ROW OF LANTERNS',
    yours: 'YOUR SHARE: 8 LETTERS',
    crossed: '',
    yesterday: 'YESTERDAY: 1 LETTER BY 1 COURIER',
  });
  assert.equal(officeLines('earth', o, 8).yours, 'YOUR 8 LETTERS: 37 → 45');
  assert.equal(officeLines('earth', o, 8).crossed, '', '37 to 45 stays inside one stage');
  assert.equal(officeLines('earth', officeOf(52, 5, 8, { letters: 0, couriers: 0 }), 8).crossed, 'A NEW ROW OF LANTERNS IS LIT');
});

await test("the post office counts each player's BEST delivered of the day, never practice, at most ten each", async () => {
  const o = office(5);
  const [best, , mid, , worst] = ranked(5);
  assert.ok(best && mid && worst);
  const [nb, nm, nw] = [best, mid, worst].map((r) => replay(r).score.delivered);
  assert.ok(nb !== undefined && nm !== undefined && nw !== undefined);
  assert.ok(nb <= 10 && nb > 0);

  const before = await o.get<TodayWire>('/today');
  assert.deepEqual(before.body.office, { letters: 0, couriers: 0, stage: 0, stageFrom: 0, stageTo: 10, yours: 0, yesterday: { letters: 0, couriers: 0 }, real: true });
  assert.equal(officeLines(before.body.world, before.body.office).title, 'BE THE FIRST COURIER TODAY');

  const a = await o.send(ANN, mid);
  assert.deepEqual(a.body.office, { ...officeOf(nm, 1, nm, { letters: 0, couriers: 0 }), gained: nm });
  // practice: the same round again, a worse one, the same one ten more times
  const b = await o.send(ANN, worst);
  assert.equal(b.body.office?.gained, 0);
  for (let i = 0; i < 10; i++) assert.equal((await o.send(ANN, mid)).body.office?.gained, 0);
  assert.equal((await o.send(ANN, mid)).body.office?.letters, nm, 'thirteen rounds, one best');
  // a better round adds only the rise
  const c = await o.send(ANN, best);
  assert.equal(c.body.office?.gained, nb - nm);
  assert.equal(c.body.office?.letters, nb);
  assert.equal(c.body.office?.yours, nb);
  assert.equal(c.body.office?.couriers, 1);
  // the old count of every round (practice too) is still there for those who read it, and is not the post office's
  assert.ok(c.body.crowd.letters > nb);
  // a second courier
  const d = await o.send(BOB, worst);
  assert.equal(d.body.office?.letters, nb + nw);
  assert.equal(d.body.office?.couriers, 2);
  assert.equal(d.body.office?.yours, nw);
  assert.deepEqual(stageOf(nb + nw), { stage: d.body.office?.stage, stageFrom: d.body.office?.stageFrom, stageTo: d.body.office?.stageTo });
  // a courier who delivers nothing is still a courier, and adds no letters
  const e = await o.send(CAT, untapped(5));
  assert.equal(replay(untapped(5)).score.delivered, 0);
  assert.equal(e.body.office?.letters, nb + nw);
  assert.equal(e.body.office?.couriers, 3);
  // signed out: the office is shown, with nothing of the visitor's in it
  o.state.who = null;
  const anon = await o.get<TodayWire>('/today');
  assert.equal(anon.body.office.letters, nb + nw);
  assert.equal(anon.body.office.yours, 0);
  // no counter in Redis is above ten for anyone
  for (const v of Object.values(await o.kv.hGetAll(KEYS.office(5)))) assert.ok(Number(v) >= 0 && Number(v) <= 10);
  // two of one player's rounds landing in the same instant cannot pass ten either
  await o.kv.hSet(KEYS.office(5), { [ANN.id]: '0' });
  o.state.who = ANN;
  o.wait();
  await Promise.all([o.post<RoundWire>('/round', pack(best)), o.post<RoundWire>('/round', pack(best))]);
  assert.ok(Number((await o.kv.hGetAll(KEYS.office(5)))[ANN.id]) <= 10);
});

await test('the post office: an archive round changes no finished day; yesterday is told; an archive post shows its own day', async () => {
  const o = office(4);
  const y = ranked(4);
  assert.ok(y[0] && y[1]);
  await o.send(ANN, y[0]);
  await o.send(BOB, y[1]);
  const n4 = replay(y[0]).score.delivered + replay(y[1]).score.delivered;
  o.state.now = noon(5);
  // cat plays yesterday's letters today: on yesterday's board, not in yesterday's post office
  const late = await o.send(CAT, y[0]);
  assert.equal(late.body.counted, true);
  assert.equal(late.body.office?.gained, 0);
  assert.equal(late.body.office?.letters, n4);
  assert.equal(late.body.office?.couriers, 2);
  await o.kv.set(KEYS.post('t3_today'), '5');
  const today = await o.get<TodayWire>('/today');
  assert.deepEqual(today.body.office.yesterday, { letters: n4, couriers: 2 });
  assert.equal(today.body.office.couriers, 0);
  assert.equal(today.body.postOffice, null, "today's own post has no second office");
  await o.kv.set(KEYS.post('t3_today'), '4');
  const archive = await o.get<TodayWire>('/today');
  assert.equal(archive.body.postDay, 4);
  assert.equal(archive.body.postOffice?.letters, n4);
  assert.equal(archive.body.postOffice?.couriers, 2);
});

await test('the week: the same guarded letters, and each courier once, Monday to Sunday', async () => {
  // 1 December 2026 (day 0) is a Tuesday: days 0 to 5 are one week, day 6 (Monday the 7th) starts the next
  assert.equal(new Date(START).getUTCDay(), 2);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((d) => weekOf(d) - weekOf(0)), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual([6, 12, 13].map((d) => weekOf(d) - weekOf(0)), [1, 1, 2]);
  const o = office(4);
  const a4 = ranked(4)[0];
  const a5 = ranked(5)[0];
  const a6 = ranked(6)[0];
  assert.ok(a4 && a5 && a6);
  await o.send(ANN, a4);
  await o.send(ANN, a4); // practice
  await o.send(BOB, a4);
  o.state.now = noon(5);
  await o.send(ANN, a5);
  const n = 2 * replay(a4).score.delivered + replay(a5).score.delivered;
  let today = await o.get<TodayWire>('/today');
  assert.deepEqual(today.body.week, { letters: n, couriers: 2 }, 'ann on two days is one courier of the week');
  assert.deepEqual(await o.kv.hGetAll(KEYS.week(weekOf(5))), { couriers: '2', letters: `${n}` });
  o.state.now = noon(6);
  await o.send(ANN, a6);
  today = await o.get<TodayWire>('/today');
  assert.deepEqual(today.body.week, { letters: replay(a6).score.delivered, couriers: 1 }, 'Monday starts a new week');
});

/* ---------- lines: the word filter and the moderators ---------- */

await test('the word filter stops the plainest abuse and lets ordinary lines through', async () => {
  for (const ok of ['the tide owes me one', 'for my mother', 'Scunthorpe says hello', 'greetings from Niger and Nigeria', 'a classic assassin of letters', 'grape harvest, late again', '']) assert.equal(fitWords(ok), true, ok);
  for (const bad of ['you bitch', 'B1TCH', 'sh!t happens', 'shiiiit', 's h i t', 'what the fuck', 'motherfucker', 'f.u.c.k', 'kys', 'go kill yourself', 'bïtches']) assert.equal(fitWords(bad), false, bad);
  const o = office(5);
  await o.send(ANN, untapped(5));
  const no = await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: 'you b1tch' }));
  assert.equal(no.status, 400);
  assert.deepEqual(no.body, { ok: false, why: 'try other words', says: '' });
  assert.equal(await o.kv.hGet(KEYS.lines(5), ANN.id), undefined, 'nothing was stored');
  // a line that got into the store before the filter is not shown to anyone either
  await o.kv.hSet(KEYS.lines(5), { [ANN.id]: 'you bitch' });
  assert.equal((await o.get<BoardWire>('/board/5')).body.rows[0]?.says, '');
  o.state.now = noon(6);
  assert.equal((await o.get<TodayWire>('/today')).body.yesterday, null);
});

await test("a moderator removes a player's line of the day: the words go, the row stays, and it stays off", async () => {
  const o = office(5);
  const [best, second] = ranked(5);
  assert.ok(best && second);
  await o.send(ANN, best);
  await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: 'ann was here' }));
  await o.send(BOB, second);
  await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: 'bob too' }));
  assert.deepEqual(await removeLine(o.kv, 5, 'nobody'), { ok: false, why: 'no line by u/nobody on day 6' });
  assert.equal((await removeLine(o.kv, 5, '')).ok, false);
  assert.equal((await removeLine(o.kv, -1, 'ann')).ok, false);
  assert.deepEqual(await removeLine(o.kv, 5, ' u/Ann '), { ok: true, why: '' });
  const board = await o.get<BoardWire>('/board/5');
  assert.deepEqual(board.body.rows.map((r) => [r.who, r.says]), [['ann', ''], ['bob', 'bob too']]);
  assert.deepEqual(board.body.rows[0]?.t, replay(best), "ann's round and place are untouched");
  // ann cannot put another line on that letter
  o.state.who = ANN;
  o.wait(61);
  const again = await o.post<LineWire>('/line', JSON.stringify({ day: 5, says: 'ann is back' }));
  assert.equal(again.status, 400);
  assert.equal(again.body.why, 'removed by a moderator');
  assert.equal((await o.get<BoardWire>('/board/5')).body.rows[0]?.says, '');
  // the next day she writes as before, and yesterday's cover line is bob's
  o.state.now = noon(6);
  await o.send(ANN, untapped(6));
  assert.equal((await o.post<LineWire>('/line', JSON.stringify({ day: 6, says: 'a new day' }))).body.ok, true);
  assert.equal((await o.get<TodayWire>('/today')).body.yesterday?.says, 'bob too');
});

/* ---------- the share card ---------- */

const outcome = (lost: Replayed['lost'], over: Partial<Replayed['score']> = {}): Replayed => {
  const delivered = lost.filter((l) => l === '').length;
  return { legal: true, why: '', score: { ...replay(untapped(5)).score, delivered, points: delivered * 100, ...over }, marks: lost.map((l) => (l === '' ? 'in' : 'miss')), lost, tapSum: 0 };
};
const ten = (...kinds: Replayed['lost']): Replayed['lost'] => {
  const all: Replayed['lost'] = [...kinds];
  while (all.length < 10) all.push('');
  return all;
};

await test('the share card: a title and one line chosen by HOW the letters were lost', () => {
  assert.deepEqual(cardOf(outcome(ten('eaten')), 'sea'), { title: 'Certified Fish Feeder', joke: 'One letter went to feed the grouper.' });
  assert.equal(cardOf(outcome(ten('eaten', 'eaten', 'ground')), 'sea').joke, 'The grouper ate 2 letters and is asking for seconds.');
  assert.equal(cardOf(outcome(ten('shut', 'shut', 'ground')), 'earth').title, 'Professional Wrong Address');
  assert.equal(cardOf(outcome(ten('ground', 'ground', 'shut')), 'earth').title, 'Gravity Victim');
  assert.deepEqual(cardOf(outcome(ten('away')), 'moon'), { title: 'Intergalactic Intern', joke: 'One letter accidentally went to Mars.' });
  assert.equal(cardOf(outcome(ten('over', 'over')), 'orbit').joke, '2 letters accidentally went to Mars.');
  assert.equal(cardOf(outcome(ten('over')), 'earth').title, 'Long-Distance Courier', 'nothing goes to Mars from Chang\'an');
  assert.equal(cardOf(outcome(ten('hull', 'hull', 'hull')), 'orbit').title, 'Hull Decorator');
  assert.equal(cardOf(outcome(ten()), 'earth').title, 'Suspiciously Good Courier');
  assert.equal(cardOf(outcome(ten(), { gold: true }), 'earth').title, 'Pigeon of the Century');
  // a tie between kinds is settled the same way every time
  assert.equal(cardOf(outcome(ten('ground', 'eaten')), 'sea').title, cardOf(outcome(ten('eaten', 'ground')), 'sea').title);
  // a newcomer's first card is no longer RETURN TO SENDER
  const none = outcome(['ground', 'ground', 'ground', 'ground', 'shut', 'ground', 'ground', 'ground', 'ground', 'ground']);
  const text = shareCard({ day: 5, world: worldOfDay(5), says: 'for *my* mother' }, 3, none);
  assert.ok(!text.toUpperCase().includes('RETURN TO SENDER'));
  const lines = text.split('  \n');
  assert.ok(lines[0]?.startsWith('Pigeon Post #6 · '));
  assert.equal(lines[1], '**Gravity Victim** · 0/10');
  assert.equal(lines[2], '⬛'.repeat(10));
  assert.equal(lines[3], 'Gravity collected 9 letters before the post office could.');
  assert.ok(text.includes('🔥 3 days') && text.includes('“for \\*my\\* mother”'));
  assert.ok(!/\b(I|my|mine|me)\b/.test(text.replace('“for \\*my\\* mother”', '')), 'written without "I": the comment may come from the app\'s account');
  assert.equal(shareCard({ day: 5, world: worldOfDay(5), says: '' }, 0, { ...none, legal: false }), '');
});

await test('the share card says how a round went, never when the taps came', async () => {
  // the outcome alone: two rounds that differ only in their tap sums get the same text
  const t = replay(sample(5, 0));
  const r = { day: 5, world: worldOfDay(5), says: '' };
  const later: Replayed = { ...t, tapSum: t.tapSum + 123 };
  assert.equal(shareCard(r, 2, later), shareCard(r, 2, t));
  // real rounds: every tap moved a few steps either way; wherever the letters still end the same way, the text is the same
  let same = 0;
  let moved = 0;
  for (let day = 0; day < 4; day++) {
    for (let k = 0; k < THUMBS.length; k++) {
      const base = sample(day, k);
      const tb = replay(base);
      const text = shareCard(base, 1, tb);
      for (const shift of [-3, -2, -1, 1, 2, 3]) {
        const other = { ...base, taps: base.taps.map((x) => (x < 0 ? x : Math.max(0, x + shift))) };
        const to = replay(other);
        if (!to.legal) continue;
        if (JSON.stringify([to.score, to.marks, to.lost]) === JSON.stringify([tb.score, tb.marks, tb.lost])) {
          assert.equal(shareCard(other, 1, to), text, `day ${day} thumb ${k} shift ${shift}`);
          if (to.tapSum !== tb.tapSum) same++;
        } else moved++;
        assert.ok(!shareCard(other, 1, to).match(/\b\d{3,}\b(?! points)/), 'no step numbers in the text');
      }
    }
  }
  assert.ok(same >= 10, `only ${same} shifted rounds kept their outcome (${moved} did not)`);
  // and the comment the server posts is that card
  const o = office(5);
  const best = ranked(5)[0];
  assert.ok(best);
  await o.send(ANN, best);
  await o.post<CommentWire>('/comment', JSON.stringify({ day: 5 }));
  assert.equal(o.comments[0]?.text, shareCard({ day: 5, world: worldOfDay(5), says: '' }, 1, replay(best)));
});

/* ---------- the daily question ---------- */

await test('the daily question: one pinned comment by the app under the daily post, and never a reason for the post to fail', async () => {
  const kv = fakeKv();
  const asked: { postId: string; text: string }[] = [];
  const submit = (title: string) => Promise.resolve(`t3_${title.length}`);
  const ask = (postId: string, text: string) => {
    asked.push({ postId, text });
    return Promise.resolve(`t1_q${asked.length}`);
  };
  const first = await ensureDailyPost(kv, noon(3), submit, ask);
  assert.equal(first.made, true);
  assert.equal(asked.length, 1);
  assert.equal(asked[0]?.postId, first.id);
  assert.equal(asked[0]?.text, questionComment(worldOfDay(3)));
  assert.ok(asked[0]?.text.includes(questionOf(worldOfDay(3)).ask));
  assert.equal(await kv.get(KEYS.question(3)), 't1_q1');
  // asked for again and again (the scheduler, the menu, an install): still one post and one question
  await ensureDailyPost(kv, noon(3) + 5000, submit, ask);
  await Promise.all([ensureDailyPost(kv, noon(3), submit, ask), ensureDailyPost(kv, noon(3), submit, ask)]);
  assert.equal(asked.length, 1);

  // Reddit refuses the comment: the post is made all the same, and nothing is recorded as asked
  const refuse = () => Promise.reject(new Error('no comment for you'));
  const made = await ensureDailyPost(kv, noon(4), submit, refuse);
  assert.equal(made.made, true);
  assert.equal(await kv.get(KEYS.day(4)), made.id);
  assert.equal(await kv.get(KEYS.question(4)), undefined);
  // ...and the next call that finds the post there asks again, once
  const later = await ensureDailyPost(kv, noon(4) + 1000, submit, ask);
  assert.deepEqual(later, { id: made.id, day: 4, made: false });
  assert.equal(await kv.get(KEYS.question(4)), 't1_q2');
  assert.equal(asked[1]?.postId, made.id);
  // a store that fails under the question does not throw either
  const broken = { ...fakeKv(), get: () => Promise.reject(new Error('redis down')) };
  await ensureQuestion(broken, 9, 't3_x', 'earth', ask);
  assert.equal(asked.length, 2);
  // the post is titled with, and asks the question of, the map the day was FROZEN with
  const kv2 = fakeKv();
  const was = otherWorld(worldOfDay(7));
  await kv2.hSet(KEYS.cal, { '7': `${was}:${seedOf(7)}` });
  const titles: string[] = [];
  await ensureDailyPost(kv2, noon(7), (title) => (titles.push(title), Promise.resolve('t3_seven')), ask);
  assert.equal(titles[0], titleOf(7, was));
  assert.equal(asked[2]?.text, questionComment(was));
  assert.deepEqual(await frozenDay(kv2, 7), { world: was, seed: seedOf(7) });
});

await test('the daily question travels with today, and a result is posted under the pinned question when there is one', async () => {
  const o = office(5);
  const today = await o.get<TodayWire>('/today');
  assert.deepEqual(today.body.question, questionOf(worldOfDay(5)));
  assert.ok(today.body.question.prompt.length > 0 && today.body.question.ask.endsWith('?'));
  const best = ranked(5)[0];
  assert.ok(best);
  await o.kv.set(KEYS.day(5), 't3_dayfive');
  await o.kv.set(KEYS.question(5), 't1_pinned');
  await o.send(ANN, best);
  assert.equal((await o.post<CommentWire>('/comment', JSON.stringify({ day: 5 }))).body.state, 'posted');
  assert.equal(o.comments[0]?.postId, 't1_pinned', 'a reply to the pinned question');
  // no pinned question that day: under the post, as before
  await o.kv.del(KEYS.question(5));
  await o.send(BOB, best);
  assert.equal((await o.post<CommentWire>('/comment', JSON.stringify({ day: 5 }))).body.state, 'posted');
  assert.equal(o.comments[1]?.postId, 't3_dayfive');
});

await test('flair: only when asked, from the best stamp, and a refusal by Reddit is a quiet no', async () => {
  const o = office(5);
  const best = ranked(5)[0];
  assert.ok(best);
  // nothing earned yet: no flair is set
  o.state.who = ANN;
  const none = await o.post<FlairWire>('/flair', '{}');
  assert.equal(none.status, 400);
  assert.deepEqual(none.body, { ok: false, why: 'earn a stamp first', text: '' });
  // playing a round, reading today and the board never set a flair by themselves
  const kept = await o.send(ANN, best);
  assert.ok(kept.body.ok && kept.body.profile.maps[worldOfDay(5)]);
  await o.get<TodayWire>('/today');
  await o.get<BoardWire>('/board/5');
  assert.equal(o.flairs.length, 0, 'never automatic');
  // asked: the stamp of the map the round was played on, under the player's own name
  const want = flairOf(kept.body.profile);
  assert.ok(want.startsWith(FLAIRS[worldOfDay(5)]));
  const worn = await o.post<FlairWire>('/flair', '{}');
  assert.equal(worn.status, 200);
  assert.deepEqual(worn.body, { ok: true, why: '', text: want });
  assert.deepEqual(o.flairs, [{ name: 'ann', text: want }]);
  assert.equal(await o.kv.get(KEYS.flair(ANN.id)), want);
  // Reddit refuses (no flair rights): status 200, ok false, nothing recorded, and the game's other routes are untouched
  o.state.who = BOB;
  await o.send(BOB, best);
  o.state.refuse = true;
  const refused = await o.post<FlairWire>('/flair', '{}');
  assert.equal(refused.status, 200);
  assert.deepEqual(refused.body, { ok: false, why: 'Reddit did not set the flair', text: '' });
  assert.equal(await o.kv.get(KEYS.flair(BOB.id)), undefined);
  assert.equal((await o.get<TodayWire>('/today')).status, 200);
  o.state.refuse = false;
  // signed out: 401; and too many asks in a minute: 429
  o.state.who = null;
  assert.equal((await o.post<FlairWire>('/flair', '{}')).status, 401);
  o.state.who = ANN;
  o.wait(61);
  for (let i = 0; i < LIMITS.flair[1]; i++) assert.equal((await o.post<FlairWire>('/flair', '{}')).status, 200);
  assert.equal((await o.post<FlairWire>('/flair', '{}')).status, 429);
});

await test('flair: the best stamp is a gold seal first, then postmarks, then points, and no stamp is no flair', () => {
  const mark = (postmarks: number, points: number, gold = false) => ({ points, delivered: postmarks >= 3 ? 10 : postmarks * 3 + 1, postmarks, gold, day: 0, rounds: 1 });
  assert.equal(flairOf({ streak: 0, longest: 0, days: {}, maps: {} }), '');
  assert.equal(flairOf({ streak: 0, longest: 0, days: {}, maps: { earth: mark(0, 300) } }), '');
  assert.equal(flairOf({ streak: 0, longest: 0, days: {}, maps: { earth: mark(2, 2000), moon: mark(1, 2600) } }), FLAIRS.earth);
  assert.equal(flairOf({ streak: 0, longest: 0, days: {}, maps: { earth: mark(2, 2000), sea: mark(2, 2000) } }), FLAIRS.sea);
  assert.equal(flairOf({ streak: 0, longest: 0, days: {}, maps: { earth: mark(3, 6000), orbit: mark(3, 5000, true) } }), `${FLAIRS.orbit} · Gold Seal`);
});

/* ---------- the Lost Letter Office: RESCUE MY LETTER ---------- */

type Office1 = ReturnType<typeof office>;
/** what the office holds for a day, as the server filed it */
const filedOn = async (o: Office1, day: number): Promise<{ id: string; n: number; mask: number; fresh: boolean; tap: number; owner: string; v: number; world: string; seed: number }[]> =>
  Object.entries(await o.kv.hGetAll(KEYS.lost(day))).map(([id, raw]) => ({ id, ...JSON.parse(raw) })).sort((a, b) => a.n - b.n);
/** a tap step that delivers this lost letter (the test looks for one the way a rescuer's eye would: by flying it) */
const goodTap = (l: LostOffer): number => {
  for (let t = 30; t < 700; t++) if (saveFlight(l.world, l.seed, l, t).kind === 'in') return t;
  assert.fail(`letter ${l.n + 1} of day ${l.day} can be saved by some tap`);
};
/** a tap step that does not */
const badTap = (l: LostOffer): number => {
  for (let t = 30; t < 700; t++) if (saveFlight(l.world, l.seed, l, t).kind !== 'in') return t;
  return -1;
};
const lostNow = async (o: Office1, who: Player): Promise<LostWire> => {
  o.state.who = who;
  return (await o.get<LostWire>('/lost')).body;
};
const tryAs = async (o: Office1, who: Player, id: string, tap: number) => {
  o.state.who = who;
  o.wait(11);
  return o.post<RescueWire>('/rescue', JSON.stringify({ id, tap }));
};

await test('lost letters: the switch is on, and only the four maps of the calendar take part', () => {
  assert.equal(LOST_OFFICE, true);
  assert.deepEqual([...LOST_MAPS].sort(), ['earth', 'moon', 'orbit', 'sea']);
  assert.equal(LOST_MOST, 3);
  assert.equal(LOST_TRIES, 3);
});

await test('lost letters: the words name the owner, the letter and the place; a sample says it is one', () => {
  const o = { who: 'ann', n: 6, sample: false };
  assert.deepEqual(offerLines({ ...o, world: 'earth' }), ['u/ann', "LOST LETTER 7 IN CHANG'AN"]);
  assert.deepEqual(offerLines({ ...o, world: 'moon' }), ['u/ann', 'LOST LETTER 7 ON THE MOON']);
  assert.deepEqual(offerLines({ ...o, world: 'orbit', sample: true }), ['SAMPLE · u/ann', 'LOST LETTER 7 AT THE STAR RING']);
  assert.deepEqual(strangerLines({ day: 5, n: 8, world: 'sea', by: 'bob', sample: false }), ['u/bob', 'DELIVERED YOUR LETTER 9']);
  assert.equal(guardianLine(0), '');
  assert.equal(guardianLine(1), 'SAVED 1 OF 3 FOR GUARDIAN');
  assert.equal(guardianLine(GUARDIAN_AT), 'LETTER GUARDIAN · 3 SAVED');
});

await test('lost letters: the FIRST round of the day files its latest three lost letters, taken from the stored round', async () => {
  const o = office(5);
  // Ann loses all ten; what she sends carries extra numbers that claim an easy letter: nothing reads them
  o.state.who = ANN;
  const sent = [RULES, 5, worldOfDay(5), Array.from({ length: 10 }, () => -1), '', { n: 0, mask: 1, fresh: true, tap: 99 }];
  const first = await o.post<RoundWire>('/round', JSON.stringify(sent));
  assert.equal(first.body.ok, true);
  const filed = await filedOn(o, 5);
  assert.deepEqual(filed.map((f) => f.n), [7, 8, 9], 'the latest three of ten lost letters');
  for (const f of filed) {
    assert.equal(f.owner, ANN.id);
    assert.equal(f.mask, 31, 'every pigeonhole was still open');
    assert.equal(f.fresh, false);
    assert.equal(f.tap, -1, 'she never tapped');
    assert.equal(f.v, RULES);
    assert.equal(f.world, worldOfDay(5));
    assert.equal(f.seed, seedOf(5));
  }
  // exactly what flying the STORED round again gives
  const stored = JSON.parse((await o.kv.hGet(KEYS.rounds(5), ANN.id)) ?? '[]');
  const again = lostOf({ v: stored[0], day: stored[1], world: stored[2], taps: stored[3], says: '' }, worldOfDay(5), seedOf(5), replay(untapped(5))).slice(-LOST_MOST);
  assert.deepEqual(filed.map((f) => [f.n, f.mask, f.fresh, f.tap]), again.map((l) => [l.n, l.mask, l.fresh, l.tap]));
  // a second round the same day (a better one, with other losses) files nothing more
  const better = await o.send(ANN, sample(5, 4));
  assert.equal(better.body.ok, true);
  assert.equal((await filedOn(o, 5)).length, 3);
  assert.equal(await o.kv.zCard(KEYS.lostOpen(5)), 3);
});

await test('lost letters: a round with pigeonholes shut files the tower as it stood, and its own failed tap', async () => {
  for (const day of [4, 5, 6, 7]) {
    for (let k = 0; k < THUMBS.length; k++) {
      const o = office(day);
      const round = sample(day, k);
      const t = replay(round);
      await o.send(ANN, round);
      const filed = await filedOn(o, day);
      const lost = t.marks.flatMap((m, n) => (m === 'miss' ? [n] : []));
      assert.ok(filed.length <= LOST_MOST);
      assert.ok(filed.length <= lost.length);
      for (const f of filed) {
        assert.ok(lost.includes(f.n), 'only letters the referee marked lost');
        assert.equal(f.tap, Math.max(-1, round.taps[f.n] ?? -1), "the owner's own tap step");
        // the filed state is the one the owner flew: with their own tap it is lost again, the same way
        const e = saveFlight(worldOfDay(day), seedOf(day), f, f.tap);
        assert.equal(e.kind, 'miss');
        assert.equal(e.kind === 'miss' ? e.where : '', t.lost[f.n]);
      }
    }
  }
});

await test('lost letters: a round on an earlier day, and practice after the first round, file nothing', async () => {
  const o = office(5);
  await o.send(ANN, untapped(4));
  assert.equal((await filedOn(o, 4)).length, 0, 'an archive round is not in the office');
  assert.equal((await filedOn(o, 5)).length, 0);
  await o.send(ANN, sample(5, 0));
  const had = (await filedOn(o, 5)).length;
  await o.send(ANN, untapped(5));
  assert.equal((await filedOn(o, 5)).length, had, 'a later round of the same day adds nothing');
});

await test('lost letters: the offer is one letter of somebody else, never your own, and only once you have played today', async () => {
  const o = office(5);
  const mine = await o.send(ANN, untapped(5));
  assert.equal(mine.body.offer, null, 'nobody else has lost a letter: nothing is offered');
  assert.equal((await lostNow(o, ANN)).offer, null);
  assert.equal((await lostNow(o, BOB)).offer, null, 'Bob has not played today yet');
  const bobs = await o.send(BOB, untapped(5));
  const offer = bobs.body.offer;
  assert.ok(offer, 'after his own round Bob is offered a letter');
  assert.equal(offer.who, 'ann');
  assert.equal(offer.day, 5);
  assert.equal(offer.left, LOST_TRIES);
  assert.equal(offer.sample, false);
  assert.ok(!offer.id.includes('t2_'), 'the ticket carries no user id');
  // every ticket Ann is ever offered is Bob's, and the other way round
  const all = await filedOn(o, 5);
  const owner = new Map(all.map((f) => [f.id, f.owner]));
  o.state.who = ANN;
  const today = await o.get<TodayWire>('/today');
  assert.ok(today.body.lost?.offer);
  assert.equal(owner.get(today.body.lost.offer.id), BOB.id);
  assert.equal(today.body.lost.offer.who, 'bob');
  assert.equal(owner.get((await lostNow(o, BOB)).offer?.id ?? ''), ANN.id);
  // Ann cannot save her own letter even by naming its ticket
  const own = all.find((f) => f.owner === ANN.id);
  assert.ok(own);
  const r = await tryAs(o, ANN, own.id, 100);
  assert.equal(r.status, 400);
  assert.equal(r.body.state, 'closed');
  assert.equal(await o.kv.hGet(KEYS.lostSaved(5), own.id), undefined);
  // signed out: nothing
  o.state.who = null;
  assert.equal((await o.get<LostWire>('/lost')).body.offer, null);
  assert.equal((await o.post<RescueWire>('/rescue', JSON.stringify({ id: own.id, tap: 100 }))).status, 401);
});

await test('lost letters: a true save is verified by one flight and marks the owner; a false one is refused; three tries a letter', async () => {
  const o = office(5);
  await o.send(ANN, untapped(5));
  const offer = (await o.send(BOB, untapped(5))).body.offer;
  assert.ok(offer);
  const good = goodTap(offer);
  const bad = badTap(offer);
  // what the owner has before anybody touches her letter
  const before = { round: await o.kv.hGet(KEYS.rounds(5), ANN.id), out: await o.kv.hGet(KEYS.outs(5), ANN.id), board: await o.kv.zRange(KEYS.board(5), 0, -1, { by: 'rank' }), office: await o.kv.hGet(KEYS.totals(5), 'office'), gpo: await o.kv.hGetAll(KEYS.office(5)), days: await o.kv.hGetAll(KEYS.days(ANN.id)), maps: await o.kv.hGetAll(KEYS.maps(ANN.id)) };
  o.state.who = ANN;
  const boardBefore = (await o.get<BoardWire>('/board/5')).body;
  // Bob: three taps that do not deliver, then no more tries, not even with a tap that would
  for (const left of [2, 1, 0]) {
    const r = await tryAs(o, BOB, offer.id, bad);
    assert.equal(r.body.state, 'missed');
    assert.equal(r.body.left, left);
    assert.equal(r.body.saved, 0);
  }
  const spent = await tryAs(o, BOB, offer.id, good);
  assert.equal(spent.body.state, 'spent');
  assert.equal(await o.kv.hGet(KEYS.lostSaved(5), offer.id), undefined, 'a fourth try saves nothing');
  assert.notEqual((await lostNow(o, BOB)).offer?.id, offer.id, 'and that letter is not offered to him again');
  // a claim that is not a tap step at all
  for (const body of ['{"id":"' + offer.id + '","tap":1.5}', '{"id":"5.x","tap":3}', '{"id":"' + offer.id + '"}', '{"id":"' + offer.id + '","tap":100,"n":0,"mask":1}'.replace('100', '99999')]) {
    o.state.who = CAT;
    o.wait(11);
    assert.equal((await o.post<RescueWire>('/rescue', body)).status, 400, body);
  }
  // Cat has not played today: the office is not open to her yet
  const early = await tryAs(o, CAT, offer.id, good);
  assert.equal(early.body.state, 'closed');
  assert.equal(await o.kv.hGet(KEYS.lostSaved(5), offer.id), undefined);
  await o.send(CAT, sample(5, 0));
  // Cat: a tap that delivers, sent with numbers that claim another letter: only the ticket and the tap are read
  o.state.who = CAT;
  o.wait(11);
  const saved = await o.post<RescueWire>('/rescue', JSON.stringify({ id: offer.id, tap: good, n: 0, mask: 1, fresh: true, world: 'earth', seed: 1 }));
  assert.equal(saved.status, 200);
  assert.equal(saved.body.state, 'saved');
  assert.equal(saved.body.saved, 1);
  assert.equal(await o.kv.hGet(KEYS.lostSaved(5), offer.id), CAT.id);
  // a second save of the same letter is not one
  await o.send(BOB, sample(5, 1));
  const DEE: Player = { id: 't2_dee', name: 'dee' };
  await o.send(DEE, sample(5, 2));
  assert.equal((await tryAs(o, DEE, offer.id, good)).body.state, 'taken');
  assert.equal(await o.kv.hGet(KEYS.honours(DEE.id), 'saved'), undefined);
  // THE OWNER: her round, outcome, board score, post office letters, calendar and album are exactly as they were
  assert.equal(await o.kv.hGet(KEYS.rounds(5), ANN.id), before.round);
  assert.equal(await o.kv.hGet(KEYS.outs(5), ANN.id), before.out);
  const boardNow = await o.kv.zRange(KEYS.board(5), 0, -1, { by: 'rank' });
  assert.deepEqual(boardNow.find((m) => m.member === ANN.id), before.board.find((m) => m.member === ANN.id));
  assert.equal((await o.kv.hGetAll(KEYS.office(5)))[ANN.id], before.gpo[ANN.id]);
  assert.deepEqual(await o.kv.hGetAll(KEYS.days(ANN.id)), before.days);
  assert.deepEqual(await o.kv.hGetAll(KEYS.maps(ANN.id)), before.maps);
  o.state.who = ANN;
  const boardAfter = (await o.get<BoardWire>('/board/5')).body;
  assert.deepEqual(boardAfter.rows.find((r) => r.mine), boardBefore.rows.find((r) => r.mine));
  // and she is told, once: the postmark with the rescuer's name, new until she has seen it, kept afterwards
  const told = (await o.get<TodayWire>('/today')).body.lost;
  assert.ok(told);
  assert.deepEqual(told.news, [{ day: 5, n: offer.n, world: offer.world, by: 'cat', sample: false }]);
  assert.deepEqual(told.strangers, told.news);
  assert.equal(told.saved, 0);
  assert.equal((await o.post<{ ok: boolean }>('/lost/seen', '{}')).body.ok, true);
  const later = (await o.get<TodayWire>('/today')).body.lost;
  assert.deepEqual(later?.news, []);
  assert.equal(later?.strangers.length, 1);
  assert.equal((await lostNow(o, CAT)).saved, 1);
});

await test('lost letters: of two saves at the same moment exactly one is kept', async () => {
  for (let run = 0; run < 5; run++) {
    const o = office(5);
    await o.send(ANN, untapped(5));
    const offer = (await o.send(BOB, sample(5, 0))).body.offer;
    assert.ok(offer);
    await o.send(CAT, sample(5, 1));
    const good = goodTap(offer);
    o.wait(11);
    const body = JSON.stringify({ id: offer.id, tap: good });
    const [b, c] = await Promise.all([o.postAs<RescueWire>(BOB, '/rescue', body), o.postAs<RescueWire>(CAT, '/rescue', body)]);
    assert.deepEqual([b.body.state, c.body.state].sort(), ['saved', 'taken']);
    const winner = b.body.state === 'saved' ? BOB : CAT;
    const loser = winner === BOB ? CAT : BOB;
    assert.equal(await o.kv.hGet(KEYS.lostSaved(5), offer.id), winner.id);
    assert.equal(await o.kv.hGet(KEYS.honours(winner.id), 'saved'), '1');
    assert.equal(await o.kv.hGet(KEYS.honours(loser.id), 'saved'), undefined);
    const mark = JSON.parse((await o.kv.hGet(KEYS.strangers(ANN.id), `5:${offer.n}`)) ?? '{}');
    assert.equal(mark.by, winner.name, 'the postmark names the one whose save was kept');
  }
});

await test("lost letters: the first player of a day is offered yesterday's unsaved letters; other rules or another frozen day close an offer quietly", async () => {
  const o = office(5);
  await o.send(ANN, untapped(5));
  o.state.now = noon(6);
  const offer = (await o.send(BOB, sample(6, 0))).body.offer;
  assert.ok(offer, "nobody else has played day 6: yesterday's letters are offered");
  assert.equal(offer.day, 5);
  assert.equal(offer.world, worldOfDay(5));
  assert.equal(offer.who, 'ann');
  // a ticket filed under other rules
  const raw = JSON.parse((await o.kv.hGet(KEYS.lost(5), offer.id)) ?? '{}');
  await o.kv.hSet(KEYS.lost(5), { [offer.id]: JSON.stringify({ ...raw, v: RULES + 1 }) });
  const closed = await tryAs(o, BOB, offer.id, goodTap(offer));
  assert.equal(closed.status, 200);
  assert.equal(closed.body.state, 'closed');
  assert.equal(await o.kv.hGet(KEYS.lostSaved(5), offer.id), undefined);
  assert.equal(await o.kv.zRank(KEYS.lostOpen(5), offer.id), undefined, 'it is off the waiting list');
  // a ticket whose day is frozen with another seed than it was filed with
  const next = closed.body.next;
  assert.ok(next);
  assert.notEqual(next.id, offer.id);
  const raw2 = JSON.parse((await o.kv.hGet(KEYS.lost(5), next.id)) ?? '{}');
  await o.kv.hSet(KEYS.lost(5), { [next.id]: JSON.stringify({ ...raw2, seed: raw2.seed + 1 }) });
  assert.notEqual((await lostNow(o, BOB)).offer?.id, next.id, 'it is not offered');
  assert.equal((await tryAs(o, BOB, next.id, goodTap(next))).body.state, 'closed');
  // the day before yesterday is never on offer
  o.state.now = noon(7);
  await o.send(CAT, sample(7, 0));
  assert.equal((await lostNow(o, CAT)).offer, null);
  const last = (await filedOn(o, 5)).find((f) => f.v === RULES && f.seed === seedOf(5));
  assert.ok(last);
  assert.equal((await tryAs(o, CAT, last.id, 100)).body.state, 'closed');
});

await test('lost letters: three letters saved make a LETTER GUARDIAN, worn beside the stamp only when asked', async () => {
  const o = office(5);
  await o.send(ANN, untapped(5));
  const best = ranked(5)[0];
  assert.ok(best);
  let offer = (await o.send(BOB, best)).body.offer;
  for (let k = 0; k < GUARDIAN_AT; k++) {
    assert.ok(offer, `letter ${k + 1} to save`);
    const r = await tryAs(o, BOB, offer.id, goodTap(offer));
    assert.equal(r.body.state, 'saved');
    assert.equal(r.body.saved, k + 1);
    offer = r.body.next;
  }
  assert.equal(offer, null, 'all three of Ann\'s letters are delivered');
  assert.equal(o.flairs.length, 0, 'saving sets no flair by itself');
  o.state.who = BOB;
  const worn = await o.post<FlairWire>('/flair', '{}');
  assert.equal(worn.body.ok, true);
  assert.match(worn.body.text, / · Letter Guardian$/);
  o.state.who = ANN;
  assert.equal((await o.get<TodayWire>('/today')).body.lost?.news.length, 3);
});

await test('lost letters: tries are rate limited per player', async () => {
  const o = office(5);
  await o.send(ANN, untapped(5));
  const offer = (await o.send(BOB, untapped(5))).body.offer;
  assert.ok(offer);
  o.state.who = BOB;
  o.wait(11);
  const seen: number[] = [];
  for (let i = 0; i < LIMITS.rescue[1] + 2; i++) seen.push((await o.post<RescueWire>('/rescue', JSON.stringify({ id: offer.id, tap: -1 }))).status);
  assert.deepEqual(seen.slice(0, LIMITS.rescue[1]), Array.from({ length: LIMITS.rescue[1] }, () => 200));
  assert.deepEqual(seen.slice(LIMITS.rescue[1]), [429, 429]);
});

await test('lost letters: switched off, nothing is filed, offered, saved or said', async () => {
  const o = office(5, false);
  const a = await o.send(ANN, untapped(5));
  const b = await o.send(BOB, untapped(5));
  assert.equal(a.body.ok, true);
  assert.equal('offer' in a.body, false);
  assert.equal('offer' in b.body, false);
  assert.deepEqual(o.kv.keys().filter((k) => k.includes('lost') || k.includes('strangers') || k.includes('honours')), []);
  o.state.who = BOB;
  const today = await o.get<TodayWire>('/today');
  assert.equal('lost' in today.body, false);
  assert.deepEqual((await o.get<LostWire>('/lost')).body, { saved: 0, strangers: [], news: [], offer: null });
  const r = await o.post<RescueWire>('/rescue', JSON.stringify({ id: '5.1', tap: 100 }));
  assert.equal(r.body.state, 'closed');
  assert.equal((await o.post<{ ok: boolean }>('/lost/seen', '{}')).body.ok, false);
  // and with the switch on, the same two rounds do file
  const on = office(5, true);
  await on.send(ANN, untapped(5));
  assert.equal((await filedOn(on, 5)).length, 3);
});
