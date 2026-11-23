import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  ErrorResponse,
  LevelStats,
  SolveRequest,
  SolveResponse,
  TodayResponse,
} from '../../shared/api';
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
