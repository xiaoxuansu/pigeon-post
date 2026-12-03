// Par Avion: the three sheets of paper that lie over the picture when asked for.
// The board (everyone's rounds on a hole), the stamp album (every day, the streak)
// and the comment (the result as text). Plain DOM built by hand, with text set as
// text: a line a player wrote on a letter is never read as markup.
import { HOLES, PLACES } from '../../game/golf';
import { airTime, tiles } from '../../game/record';
import type { Entry, Profile } from './store';

type Tag = 'div' | 'p' | 'h2' | 'h3' | 'span' | 'button' | 'pre' | 'ol' | 'li';
const el = (tag: Tag, cls: string, text = ''): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  if (e instanceof HTMLButtonElement) e.type = 'button';
  return e;
};
const head = (root: HTMLElement, title: string, onClose: () => void) => {
  const bar = el('div', 'sh-head');
  bar.append(el('h2', '', title));
  const x = el('button', 'sh-x', 'Close');
  x.addEventListener('click', onClose);
  bar.append(x);
  root.append(bar);
};
const TILE: Record<string, string> = { '🟩': 'in', '🟨': 'near', '🟧': 'far', '⬛': 'lost' };
/** The row of squares of a round, as small blocks of colour (the same squares the comment carries as emoji). */
const squares = (e: Entry): HTMLElement => {
  const row = el('span', 'sq');
  for (const ch of tiles(e.round, e.t)) {
    const k = TILE[ch];
    if (k) row.append(el('span', `sq-${k}`));
  }
  row.setAttribute('aria-label', e.t.delivered ? `${e.t.throws} throws` : 'not delivered');
  return row;
};

export type BoardAsk = { title: string; local: boolean; entries: Entry[]; par: number; stampsOnHole: number; onReplay: (e: Entry) => void; onClose: () => void };
export const boardSheet = (root: HTMLElement, a: BoardAsk): void => {
  root.replaceChildren();
  head(root, a.title, a.onClose);
  const samples = a.entries.filter((e) => e.sample).length;
  if (a.local) root.append(el('p', 'sh-warn', `No server yet, so nobody else is here. The ${samples} rounds marked SAMPLE were thrown by a script under this game's rules, not by people. Yours is real.`));
  const key = el('p', 'sh-key');
  for (const [k, t] of [['in', 'in the jar'], ['near', 'nearer'], ['far', 'further off'], ['lost', 'lost']]) {
    const one = el('span', 'sq');
    one.append(el('span', `sq-${k}`));
    key.append(one, el('span', '', ` ${t}  `));
  }
  root.append(key);
  const list = el('ol', 'sh-rows');
  a.entries.forEach((e, i) => {
    const row = el('li', e.mine ? 'row mine' : 'row');
    const top = el('div', 'row-top');
    top.append(el('span', 'row-n', e.t.delivered ? `${i + 1}` : '–'));
    top.append(el('span', 'row-who', e.who));
    if (e.sample) top.append(el('span', 'chip', 'Sample'));
    if (e.mine) top.append(el('span', 'chip you', 'You'));
    top.append(squares(e));
    // one throw is an ace; ties are parted by time in the air, which the referee counts
    const score = e.t.delivered ? `${e.t.throws === 1 ? 'ACE' : e.t.throws === a.par ? `${e.t.throws} par` : `${e.t.throws}`} · ${airTime(e.t.steps)}s` : 'gave up';
    top.append(el('span', 'row-score', score));
    if (a.stampsOnHole) top.append(el('span', e.t.stamps >= a.stampsOnHole ? 'stamp got' : 'stamp', ''));
    const go = el('button', 'row-play', 'Replay');
    go.setAttribute('aria-label', `Replay ${e.mine ? 'your round' : `the ${e.sample ? 'sample ' : ''}round of ${e.who}`}`);
    go.addEventListener('click', () => a.onReplay(e));
    top.append(go);
    row.append(top);
    const says = e.round.says.trim();
    if (says) row.append(el('p', 'row-says', `“${says}”`));
    list.append(row);
  });
  root.append(list);
  if (a.entries.length === 0) root.append(el('p', 'sh-dim', 'Nothing yet.'));
};

export type Slot = { i: number; day: number; state: 'locked' | 'open' | 'today'; opens: string };
export type AlbumAsk = { profile: Profile; slots: Slot[]; teaser: string; onPlay: (i: number) => void; onBoard: (i: number) => void; onClose: () => void };
export const albumSheet = (root: HTMLElement, a: AlbumAsk): void => {
  root.replaceChildren();
  head(root, 'Stamp album', a.onClose);
  const done = HOLES.filter((h) => a.profile.holes[h.id]).length;
  const stamped = HOLES.filter((h) => (a.profile.holes[h.id]?.stamps ?? 0) >= (h.stamps?.length ?? 1)).length;
  const sum = el('div', 'al-sum');
  for (const [n, t] of [[`${a.profile.streak}`, a.profile.streak === 1 ? 'day streak' : 'days streak'], [`${done}/${HOLES.length}`, 'delivered'], [`${stamped}/${HOLES.length}`, 'stamps'], [`${a.profile.longest}`, 'longest streak']]) {
    const cell = el('div', 'al-n');
    cell.append(el('span', 'big', n), el('span', '', t));
    sum.append(cell);
  }
  root.append(sum);
  const places = [...new Set(HOLES.map((h) => h.place))];
  for (const pl of places) {
    root.append(el('h3', '', PLACES[pl]?.name ?? pl));
    const grid = el('div', 'al-grid');
    for (const s of a.slots) {
      const h = HOLES[s.i];
      if (!h || h.place !== pl) continue;
      const mark = a.profile.holes[h.id];
      const got = !!mark && mark.stamps >= (h.stamps?.length ?? 1);
      const card = el('div', `al-slot ${s.state}${mark ? ' done' : ''}`);
      const st = el('div', `al-stamp ${pl}${got ? ' got' : mark ? ' plain' : ''}`);
      st.append(el('span', '', s.state === 'locked' ? '?' : `${s.day + 1}`));
      card.append(st);
      const txt = el('div', 'al-txt');
      txt.append(el('span', 'al-day', `Day ${s.day + 1}${s.state === 'today' ? ' · today' : ''}`));
      txt.append(el('span', 'al-name', s.state === 'locked' ? 'Not yet open' : h.name));
      txt.append(el('span', 'al-score', s.state === 'locked' ? s.opens : mark ? `${mark.n} throw${mark.n === 1 ? '' : 's'} · par ${h.par}${got ? ' · stamp' : ' · no stamp yet'}` : 'Not delivered yet'));
      card.append(txt);
      if (s.state !== 'locked') {
        const acts = el('div', 'al-acts');
        const play = el('button', '', mark ? 'Again' : 'Play');
        play.addEventListener('click', () => a.onPlay(s.i));
        acts.append(play);
        if (mark) {
          const b = el('button', '', 'Board');
          b.addEventListener('click', () => a.onBoard(s.i));
          acts.append(b);
        }
        card.append(acts);
      }
      grid.append(card);
    }
    root.append(grid);
  }
  root.append(el('p', 'sh-teaser', a.teaser));
};

export type ShareAsk = { text: string; referee: string; copied: boolean; local: boolean; onCopy: () => void; onClose: () => void };
export const shareSheet = (root: HTMLElement, a: ShareAsk): void => {
  root.replaceChildren();
  head(root, 'Your comment', a.onClose);
  root.append(el('pre', 'sh-pre', a.text));
  root.append(el('p', a.copied ? 'sh-ok' : 'sh-dim', a.copied ? 'Copied. Paste it under today\'s post.' : 'Could not reach the clipboard here: press and hold the text to copy it.'));
  const again = el('button', 'sh-btn', a.copied ? 'Copy again' : 'Copy');
  again.addEventListener('click', a.onCopy);
  root.append(again);
  if (a.referee) root.append(el('p', 'sh-dim', a.referee));
  root.append(el('p', 'sh-dim', `It shows how the round went, never how it was done: no carriers, no directions. ${a.local ? 'On Reddit this button posts it as your comment in one tap.' : ''}`));
};
