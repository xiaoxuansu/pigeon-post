import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  ErrorResponse,
  LevelStats,
  PublishLevelRequest,
  PublishLevelResponse,
  SolveRequest,
  SolveResponse,
  TodayResponse,
  UserLevelListResponse,
  UserLevelResponse,
  UserLevelResultRequest,
} from '../../shared/api';
import type { UserLevel, UserLevelStats } from '../../shared/userLevels';
import { normalizeProps, parseUserLevel, validateUserLevel } from '../../shared/userLevels';
import {
  dayKeyFor,
  dayNumberFor,
  isLevelId,
  levelForDay,
} from '../../shared/levels';

export const api = new Hono();

const statsKey = (dayKey: string, field: string): string =>
  `stats:${dayKey}:${field}`;

const readStats = async (dayKey: string): Promise<LevelStats> => {
  const [solvesRaw, twistsRaw, trapsRaw] = await Promise.all([
    redis.get(statsKey(dayKey, 'solves')),
    redis.get(statsKey(dayKey, 'twists')),
    redis.get(statsKey(dayKey, 'traps')),
  ]);
  const players = solvesRaw ? parseInt(solvesRaw, 10) : 0;
  const twists = twistsRaw ? parseInt(twistsRaw, 10) : 0;
  const traps = trapsRaw ? parseInt(trapsRaw, 10) : 0;
  return {
    players,
    avgTwists: players > 0 ? Math.round((twists / players) * 10) / 10 : 0,
    trapPct: players > 0 ? Math.round((traps / players) * 100) : 0,
  };
};

const streakKey = (userId: string): string => `streak:${userId}`;

const readStreak = async (userId: string | undefined): Promise<number> => {
  if (!userId) return 0;
  const raw = await redis.get(streakKey(userId));
  if (!raw) return 0;
  const [, count] = raw.split('|');
  return count ? parseInt(count, 10) : 0;
};

/** Bumps the streak once per UTC day; repeat solves on the same day keep it. */
const bumpStreak = async (
  userId: string | undefined,
  nowMs: number
): Promise<number> => {
  if (!userId) return 0;
  const today = dayKeyFor(nowMs);
  const yesterday = dayKeyFor(nowMs - 86_400_000);
  const raw = await redis.get(streakKey(userId));
  let streak = 1;
  if (raw) {
    const [last, countRaw] = raw.split('|');
    const count = countRaw ? parseInt(countRaw, 10) : 0;
    if (last === today) return count;
    if (last === yesterday) streak = count + 1;
  }
  await redis.set(streakKey(userId), `${today}|${streak}`);
  return streak;
};

api.get('/today', async (c) => {
  try {
    const now = Date.now();
    const dayKey = dayKeyFor(now);
    const dayNumber = dayNumberFor(now);

    const [calendarRaw, username, stats, streak] = await Promise.all([
      redis.get(`calendar:${dayKey}`),
      reddit.getCurrentUsername(),
      readStats(dayKey),
      readStreak(context.userId),
    ]);

    const levelId =
      calendarRaw && isLevelId(calendarRaw)
        ? calendarRaw
        : levelForDay(dayNumber);

    return c.json<TodayResponse>({
      type: 'today',
      dayKey,
      dayNumber,
      levelId,
      username: username ?? 'player',
      streak,
      stats,
    });
  } catch (error) {
    console.error('API /today error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to load today’s level' },
      400
    );
  }
});

/* ---------------- Community levels ---------------- */

const ulevelKey = (id: string): string => `ulevel:${id}`;
const ustatsKey = (id: string): string => `ulevelstats:${id}`;

const readUStats = async (id: string): Promise<UserLevelStats> => {
  const raw = await redis.get(ustatsKey(id));
  if (!raw) return { plays: 0, solves: 0, fooled: 0 };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      'plays' in parsed &&
      'solves' in parsed &&
      'fooled' in parsed
    ) {
      const { plays, solves, fooled } = parsed;
      return {
        plays: typeof plays === 'number' ? plays : 0,
        solves: typeof solves === 'number' ? solves : 0,
        fooled: typeof fooled === 'number' ? fooled : 0,
      };
    }
  } catch {
    // corrupted stats fall back to zero
  }
  return { plays: 0, solves: 0, fooled: 0 };
};

api.post('/levels', async (c) => {
  try {
    const body = await c.req.json<PublishLevelRequest>();
    const draft = {
      title: String(body.title ?? '').trim(),
      hint: String(body.hint ?? '').trim(),
      props: normalizeProps(Array.isArray(body.props) ? body.props : []),
      solution: body.solution,
    };
    const err = validateUserLevel(draft);
    if (err) {
      return c.json<ErrorResponse>({ status: 'error', message: err }, 400);
    }
    const author = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const id = `ul_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const level: UserLevel = { id, author, createdAt: Date.now(), ...draft };
    await Promise.all([
      redis.set(ulevelKey(id), JSON.stringify(level)),
      redis.zAdd('ulevels', { member: id, score: level.createdAt }),
    ]);
    return c.json<PublishLevelResponse>({ type: 'published', id });
  } catch (error) {
    console.error('API /levels POST error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to publish the level' },
      400
    );
  }
});

api.get('/levels', async (c) => {
  try {
    const entries = await redis.zRange('ulevels', 0, 49, {
      by: 'rank',
      reverse: true,
    });
    const ids = entries.map((e) => e.member);
    const levels = await Promise.all(
      ids.map(async (id) => {
        const [raw, stats] = await Promise.all([
          redis.get(ulevelKey(id)),
          readUStats(id),
        ]);
        if (!raw) return null;
        const lv = parseUserLevel(raw);
        if (!lv) return null;
        return {
          id: lv.id,
          author: lv.author,
          title: lv.title,
          plays: stats.plays,
          fooledPct:
            stats.plays > 0 ? Math.round((stats.fooled / stats.plays) * 100) : 0,
        };
      })
    );
    return c.json<UserLevelListResponse>({
      type: 'levels',
      levels: levels.filter((l) => l !== null),
    });
  } catch (error) {
    console.error('API /levels GET error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to list levels' },
      400
    );
  }
});

api.get('/levels/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const raw = await redis.get(ulevelKey(id));
    if (!raw) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Not found' }, 404);
    }
    const level = parseUserLevel(raw);
    if (!level) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Not found' }, 404);
    }
    const stats = await readUStats(id);
    return c.json<UserLevelResponse>({
      type: 'level',
      level,
      plays: stats.plays,
      fooledPct:
        stats.plays > 0 ? Math.round((stats.fooled / stats.plays) * 100) : 0,
    });
  } catch (error) {
    console.error('API /levels/:id error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to load the level' },
      400
    );
  }
});

api.post('/levels/:id/result', async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json<UserLevelResultRequest>();
    const stats = await readUStats(id);
    const next: UserLevelStats = {
      plays: stats.plays + 1,
      solves: stats.solves + (body.solved ? 1 : 0),
      fooled: stats.fooled + (body.fooled ? 1 : 0),
    };
    await redis.set(ustatsKey(id), JSON.stringify(next));
    return c.json({ type: 'ok' });
  } catch (error) {
    console.error('API /levels/:id/result error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to record the result' },
      400
    );
  }
});

api.post('/solve', async (c) => {
  try {
    const now = Date.now();
    const dayKey = dayKeyFor(now);
    const body = await c.req.json<SolveRequest>();
    const twists = Number.isFinite(body.twists)
      ? Math.max(0, Math.min(999, Math.floor(body.twists)))
      : 0;

    await Promise.all([
      redis.incrBy(statsKey(dayKey, 'solves'), 1),
      twists > 0
        ? redis.incrBy(statsKey(dayKey, 'twists'), twists)
        : Promise.resolve(0),
      body.firstWasTrap
        ? redis.incrBy(statsKey(dayKey, 'traps'), 1)
        : Promise.resolve(0),
    ]);

    const [stats, streak] = await Promise.all([
      readStats(dayKey),
      bumpStreak(context.userId, now),
    ]);

    return c.json<SolveResponse>({ type: 'solve', stats, streak });
  } catch (error) {
    console.error('API /solve error:', error);
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Failed to record the solve' },
      400
    );
  }
});
