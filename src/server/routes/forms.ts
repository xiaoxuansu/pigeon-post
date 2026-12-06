// What the app's forms are sent to (devvit.json `forms`). Only moderators are ever shown them (the menu
// items that open them are `forUserType: moderator`).
import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { redis } from '@devvit/web/server';
import { dayOf } from '../../game/rescueRecord';
import { isRecord } from '../../proto/rescue/store';
import { hideFromChronicle, removeLine } from '../core/pp';

export const forms = new Hono();

/** the form's values: Reddit sends them as the body (some clients wrap them in `values`) */
const valuesOf = (raw: unknown): Record<string, unknown> => (isRecord(raw) ? (isRecord(raw.values) ? raw.values : raw) : {});

forms.post('/line-remove', async (c) => {
  try {
    const raw: unknown = await c.req.json();
    const v = valuesOf(raw);
    const who = typeof v.username === 'string' ? v.username : '';
    // the form shows days as the post titles do, from 1
    const day = Number(v.day) - 1;
    if (!Number.isInteger(day) || day < 0 || day > dayOf(Date.now())) return c.json<UiResponse>({ showToast: 'No such day.' }, 200);
    const done = await removeLine(redis, day, who);
    // the same form may also take the player's NAME off the day's chronicle (a removed line does that by itself)
    const hid = v.chronicle === true ? await hideFromChronicle(redis, day, who) : { ok: false, why: '' };
    const said = [done.ok ? 'Line removed' : '', hid.ok ? 'name taken off the chronicle' : ''].filter((x) => x).join('; ');
    return c.json<UiResponse>({ showToast: said ? { text: `${said} (day ${day + 1}).`, appearance: 'success' } : `Nothing removed: ${[done.why, hid.why].filter((x) => x).join('; ')}.` }, 200);
  } catch (error) {
    console.error('pp line-remove form:', error);
    return c.json<UiResponse>({ showToast: 'The line could not be removed.' }, 200);
  }
});
