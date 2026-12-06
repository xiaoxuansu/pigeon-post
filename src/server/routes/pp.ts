// Pigeon Post's routes, mounted at /api/pp. Each one is a thin door onto ../core/pp.ts; the page's side of
// the same doors is redditStore() in src/proto/rescue/store.ts.
//   GET  /today        the day, its map and seed, who is asking, their record, streak and album, the crowd so far
//   POST /round        body: pack(round), ten tap steps. The referee replays it; nothing else is believed.
//   GET  /board/:day   the day's best rows, the caller's place, the day's totals
//   POST /line         body: { day, says }: the line on the caller's letter
//   POST /report       body: { day, who }: the caller reports the line on that player's letter (moderators see the count)
//   POST /comment      body: { day }: the caller's row as a comment in their own name (only from its button)
//   POST /flair        no body: the caller's best stamp as their user flair here (only from its key in the album)
//   GET  /lost         the Lost Letter Office for the caller: letters saved, strangers' postmarks, one letter to save
//   POST /lost/seen    no body: the caller has been shown their new postmarks
//   POST /rescue       body: { id, tap }: one try at a lost letter; the server flies it once from the filed state
import { Hono } from 'hono';
import type { Context } from 'hono';
import { BODY_MAX, boardFor, lostNow, postComment, reportLine, rescueLetter, saveRound, seeStrangers, todayFor, wearFlair, writeLine } from '../core/pp';
import type { Deps } from '../core/pp';

/** the body as JSON, read only when it is small: `big` when it is not, `bad` when it is not JSON */
const bodyOf = async (c: Context): Promise<{ kind: 'ok'; value: unknown } | { kind: 'big' } | { kind: 'bad' }> => {
  if (Number(c.req.header('content-length') ?? '0') > BODY_MAX) return { kind: 'big' };
  const text = await c.req.text();
  if (text.length > BODY_MAX) return { kind: 'big' };
  try {
    const value: unknown = JSON.parse(text);
    return { kind: 'ok', value };
  } catch {
    return { kind: 'bad' };
  }
};

export const ppRoutes = (deps: Deps): Hono => {
  const pp = new Hono();

  pp.get('/today', async (c) => c.json(await todayFor(deps)));

  pp.get('/board/:day', async (c) => {
    const raw = c.req.param('day');
    const board = /^\d{1,6}$/.test(raw) ? await boardFor(deps, Number(raw)) : null;
    return board ? c.json(board) : c.json({ status: 'error', message: 'no such day' }, 404);
  });

  pp.post('/round', async (c) => {
    const body = await bodyOf(c);
    if (body.kind !== 'ok') return c.json({ ok: false, why: body.kind === 'big' ? 'too big' : 'not a round' }, body.kind === 'big' ? 413 : 400);
    const a = await saveRound(deps, body.value);
    return c.json(a.body, a.status);
  });

  pp.post('/line', async (c) => {
    const body = await bodyOf(c);
    if (body.kind !== 'ok') return c.json({ ok: false, why: body.kind === 'big' ? 'too long' : 'not a line', says: '' }, body.kind === 'big' ? 413 : 400);
    const a = await writeLine(deps, body.value);
    return c.json(a.body, a.status);
  });

  pp.post('/report', async (c) => {
    const body = await bodyOf(c);
    if (body.kind !== 'ok') return c.json({ ok: false, why: 'not a report' }, body.kind === 'big' ? 413 : 400);
    const a = await reportLine(deps, body.value);
    return c.json(a.body, a.status);
  });

  pp.post('/comment', async (c) => {
    const body = await bodyOf(c);
    if (body.kind !== 'ok') return c.json({ state: 'failed', why: 'not a request' }, body.kind === 'big' ? 413 : 400);
    const a = await postComment(deps, body.value);
    return c.json(a.body, a.status);
  });

  pp.post('/flair', async (c) => {
    const a = await wearFlair(deps);
    return c.json(a.body, a.status);
  });

  pp.get('/lost', async (c) => {
    const a = await lostNow(deps);
    return c.json(a.body, a.status);
  });

  pp.post('/lost/seen', async (c) => {
    const a = await seeStrangers(deps);
    return c.json(a.body, a.status);
  });

  pp.post('/rescue', async (c) => {
    const body = await bodyOf(c);
    if (body.kind !== 'ok') return c.json({ state: 'closed', why: 'not a rescue', left: 0, saved: 0, next: null }, body.kind === 'big' ? 413 : 400);
    const a = await rescueLetter(deps, body.value);
    return c.json(a.body, a.status);
  });

  pp.onError((error, c) => {
    console.error('pp route error:', error);
    return c.json({ ok: false, why: 'the post office is closed for a moment', status: 'error' }, 500);
  });
  return pp;
};
