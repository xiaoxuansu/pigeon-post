// Pigeon Post, the rescue game: the two sheets of paper that lie over the picture when asked for.
// The board (everyone's round on a day's ten letters, and the line on the player's own letter) and the
// comment (the result as text). Plain DOM built by hand, with text set as text: a line a player wrote
// on a letter is never read as markup. (The stamp album is drawn on the canvas, in ../rescue.ts.)
import { SAYS_MAX } from '../../game/rescueRecord';
import type { Mark } from '../../game/rescueRecord';
import type { Entry } from './store';

type Tag = 'div' | 'p' | 'h2' | 'span' | 'button' | 'pre' | 'ol' | 'li' | 'label';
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
const WORD: Record<Mark, string> = { in: 'in', perfect: 'perfect', lucky: 'lucky bounce', miss: 'lost' };
/** The ten squares of a round as small blocks of colour (the same squares the comment carries as emoji). */
const squares = (marks: Mark[]): HTMLElement => {
  const row = el('span', 'sq');
  for (const m of marks) row.append(el('span', `sq-${m}`));
  row.setAttribute('aria-label', marks.map((m) => WORD[m]).join(', '));
  return row;
};

export type BoardAsk = {
  title: string;
  /** a standalone test build whose store is the local stand-in: the sheet may say so in one small line */
  local: boolean;
  /** inside a Reddit post, where the result can be posted as a comment */
  reddit: boolean;
  entries: Entry[];
  /** the line already on the player's letter */
  line: string;
  /** the day's postcard question in full, and short enough to stand in the empty line */
  ask: string;
  prompt: string;
  /** one line about the line just written, when the store did not keep it ('' otherwise) */
  note: string;
  /** true once the player has a round on this board */
  played: boolean;
  /**
   * THE LIVING POSTCARD of the day, above the rows (not set: the day has none to show): its name and goal, the count,
   * the flock in words, and the day's chronicle, one row for each of the five levels (`done`: crossed)
   */
  postcard?: { head: string; count: string; flock: string; title: string; rows: { text: string; done: boolean }[] };
  /** on Reddit: reports the line on that player's letter to the moderators (not set: there is nobody to report to) */
  onReport?: (who: string) => void;
  onLine: (says: string) => void;
  onShare: () => void;
  onClose: () => void;
};
export const boardSheet = (root: HTMLElement, a: BoardAsk): void => {
  root.replaceChildren();
  head(root, a.title, a.onClose);
  const key = el('p', 'sh-key');
  for (const m of ['in', 'perfect', 'lucky', 'miss'] satisfies Mark[]) {
    const one = el('span', 'sq');
    one.append(el('span', `sq-${m}`));
    key.append(one, el('span', '', ` ${WORD[m]}   `));
  }
  root.append(key);
  if (a.postcard) {
    // the day's chronicle: who crossed each community level (a user name, as the rows below show them; nothing anybody typed)
    const box = el('div', 'sh-post');
    box.append(el('p', 'sh-post-head', a.postcard.head));
    const said = [a.postcard.count, a.postcard.flock].filter((x) => x).join(' · ');
    if (said) box.append(el('p', 'sh-dim', said));
    box.append(el('p', 'sh-post-title', a.postcard.title));
    const lines = el('ol', 'sh-post-rows');
    for (const r of a.postcard.rows) lines.append(el('li', r.done ? 'done' : '', r.text));
    box.append(lines);
    root.append(box);
  }
  const list = el('ol', 'sh-rows');
  a.entries.forEach((e, i) => {
    const row = el('li', e.mine ? 'row mine' : 'row');
    const top = el('div', 'row-top');
    top.append(el('span', 'row-n', `${i + 1}`));
    // the name has the room of the row: the player's own row is marked by its colour, not by a chip beside the name
    const who = el('span', 'row-who', e.who);
    who.title = e.who;
    top.append(who);
    if (e.sample) top.append(el('span', 'chip', 'Sample'));
    if (e.mine) row.setAttribute('aria-label', 'Your row');
    // one line a row: place, name, the ten squares, points (the squares say how many went in and how)
    const s = e.t.score;
    const sq = squares(e.t.marks);
    sq.title = `${s.delivered}/10${s.perfect ? ` · ${s.perfect} perfect` : ''}${s.bestCombo >= 2 ? ` · ×${s.bestCombo}` : ''}${s.gold ? ' · gold seal' : ''}`;
    top.append(sq);
    // a gold seal shows as the points on gold
    top.append(el('span', s.gold ? 'row-score gold' : 'row-score', `${s.points}`));
    row.append(top);
    const says = e.round.says.trim();
    if (says) {
      const line = el('p', 'row-says', `“${says}”`);
      const report = a.onReport;
      if (report && !e.mine && !e.sample) {
        // a line somebody else wrote can be reported to the moderators: one small key, and it says when it is done
        const key = el('button', 'row-rep', 'Report');
        key.title = 'Report this line to the moderators';
        key.addEventListener('click', () => {
          key.textContent = 'Reported';
          key.setAttribute('disabled', '');
          report(e.who);
        });
        line.append(' ', key);
      }
      row.append(line);
    }
    list.append(row);
  });
  root.append(list);
  if (a.entries.length === 0) root.append(el('p', 'sh-dim', 'Nobody has finished these ten letters yet. Be the first courier on the board.'));
  else root.append(el('p', 'sh-dim', 'Ranked by points, perfects, then earlier taps.'));
  if (a.played) {
    // the line on the letter: one short line, shown on the player's own row. The day's question asks for it.
    const box = el('div', 'sh-line');
    const lab = el('label', '', a.ask);
    const input = document.createElement('input');
    input.type = 'text';
    input.id = 'r-line';
    input.maxLength = SAYS_MAX;
    input.value = a.line;
    input.placeholder = a.prompt;
    input.autocomplete = 'off';
    lab.setAttribute('for', 'r-line');
    const save = el('button', 'sh-btn', a.line ? 'Change line' : 'Write it');
    save.addEventListener('click', () => a.onLine(input.value));
    input.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') a.onLine(input.value);
    });
    const share = el('button', 'sh-btn hot', a.reddit ? 'Comment' : 'Copy as comment');
    share.addEventListener('click', a.onShare);
    const acts = el('div', 'sh-acts');
    acts.append(save, share);
    box.append(lab, input);
    if (a.note) box.append(el('p', 'sh-warn', a.note));
    box.append(acts);
    root.append(box);
  } else root.append(el('p', 'sh-dim', 'Finish the ten letters to put your own row here.'));
  // a standalone test build only (never the Reddit post): one small line that this board is the stand-in
  if (a.local) root.append(el('p', 'sh-note', 'Test build: rows marked SAMPLE are scripted rounds.'));
};

export type ShareAsk = {
  text: string;
  /**
   * 'ready': nothing sent yet. 'posted': it is a comment now. 'copied' / 'failed': the clipboard took it, or did not.
   * 'fellback': Reddit did not take the comment, and the text was copied instead. 'unposted': neither worked.
   */
  state: 'ready' | 'copied' | 'posted' | 'failed' | 'fellback' | 'unposted';
  /** the day the comment belongs to, as shown (from 1) */
  day: number;
  reddit: boolean;
  /** the player's user name on Reddit, '' when it is not known */
  who: string;
  local: boolean;
  onPost: () => void;
  onCopy: () => void;
  onBoard: () => void;
  onClose: () => void;
};
export const shareSheet = (root: HTMLElement, a: ShareAsk): void => {
  root.replaceChildren();
  head(root, 'Your comment', a.onClose);
  root.append(el('pre', 'sh-pre', a.text));
  const SAID: Record<ShareAsk['state'], string> = {
    ready: `Nothing is posted until you press the button. It goes under the Day ${a.day} post, in your name.`,
    posted: `Posted: it is a comment under the Day ${a.day} post now (one a day).`,
    copied: a.reddit ? 'Copied. Paste it as a comment under this post.' : 'Copied. Paste it under today\'s post.',
    failed: 'Could not reach the clipboard here: press and hold the text to copy it.',
    fellback: 'Reddit did not take the comment. The text is copied instead: paste it under this post.',
    unposted: 'Reddit did not take the comment, and the clipboard is closed here: press and hold the text to copy it.',
  };
  root.append(el('p', a.state === 'posted' || a.state === 'copied' ? 'sh-ok' : 'sh-dim', SAID[a.state]));
  if (a.reddit && a.state !== 'posted') {
    // the one key that posts: pressed by the player, never by the game
    const post = el('button', 'sh-btn wide', a.who ? `Post as u/${a.who}` : 'Post as a comment');
    post.addEventListener('click', a.onPost);
    root.append(post);
  }
  const again = el('button', 'sh-btn', a.state === 'copied' || a.state === 'fellback' ? 'Copy again' : 'Copy');
  again.addEventListener('click', a.onCopy);
  const board = el('button', 'sh-btn', 'Board');
  board.addEventListener('click', a.onBoard);
  const acts = el('div', 'sh-acts');
  acts.append(again, board);
  root.append(acts);
  root.append(el('p', 'sh-dim', 'It shows how the round went, never when you tapped.'));
  if (a.local) root.append(el('p', 'sh-note', 'Test build: this only copies the text.'));
};
