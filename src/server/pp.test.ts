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
const { BODY_MAX, BOARD_ROWS, KEYS, LIMITS, cleanLine } = await import('./core/pp');
const { LOCK_SECONDS, ensureDailyPost, titleOf } = await import('./core/daily');
const { ppRoutes } = await import('./routes/pp');
type DayRound = import('../game/rescueRecord').DayRound;
type Player = import('./core/pp').Player;
type BoardWire = import('../proto/rescue/store').BoardWire;
type RoundWire = import('../proto/rescue/store').RoundWire;
type TodayWire = import('../proto/rescue/store').TodayWire;
type LineWire = import('../proto/rescue/store').LineWire;
type CommentWire = import('../proto/rescue/store').CommentWire;

/* ---------- a post office on a desk ---------- */

const ANN: Player = { id: 't2_ann', name: 'ann' };
const BOB: Player = { id: 't2_bob', name: 'bob' };
const CAT: Player = { id: 't2_cat', name: 'cat' };
/** noon on day `d` of the route */
const noon = (d: number): number => START + d * DAY_MS + DAY_MS / 2;

const office = (day = 5) => {
  const kv = fakeKv();
  const state: { now: number; who: Player | null; postId: string | undefined; refuse: boolean } = { now: noon(day), who: ANN, postId: 't3_today', refuse: false };
  const comments: { postId: string; text: string; as: string }[] = [];
  const app = ppRoutes({
    kv,
    now: () => state.now,
    player: () => Promise.resolve(state.who),
    postId: () => state.postId,
    commentAs: (postId, text) => {
      if (state.refuse) return Promise.reject(new Error('refused'));
      comments.push({ postId, text, as: state.who ? state.who.name : '' });
      return Promise.resolve();
    },
  });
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
  return { kv, state, comments, wait, get, post, send };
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
  assert.equal(o.kv.keys().filter((k) => !k.startsWith('pp:rl:')).length, 0);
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
