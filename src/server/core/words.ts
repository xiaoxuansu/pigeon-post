// A small word filter for the one piece of free text in the game: the sixty-character line on a letter,
// which other players see on the board and on the cover. It is a first net, not a moderator: it stops the
// plainest slurs and abuse, and the moderators' menu item (routes/menu.ts, "remove a player's line") is
// what handles everything a list cannot know. Longer answers belong in Reddit's comments, under Reddit's
// own moderation.

/** refused wherever they appear, even inside other letters or spelled with digits and spaces */
const ANYWHERE = ['nigger', 'nigga', 'faggot', 'retard', 'tranny', 'wetback', 'rapist', 'fuck', 'killyourself'];
/** refused as words of their own (with a plain ending: -s, -ed, -ing, -er), so that Scunthorpe may still write home */
const WORDS = ['cunt', 'shit', 'bitch', 'whore', 'slut', 'rape', 'fag', 'kike', 'chink', 'spic', 'kys', 'nazi'];
const ENDINGS = ['', 's', 'es', 'ed', 'ing', 'er', 'ers', 'y'];
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

/** lower case, accents off, digits read as the letters they stand in for */
const plain = (raw: string): string =>
  raw
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[013457@$!]/g, (c) => LEET[c] ?? c);
/** a run of one letter made a single one ("shiiit"): only ever used on whole words */
const squeeze = (s: string): string => s.replace(/(.)\1+/g, '$1');
/** three or more of one letter made two: gentle enough for whole lines (Niger and Nigeria stay countries) */
const trim = (s: string): string => s.replace(/(.)\1{2,}/g, '$1$1');

const anywhere = ANYWHERE;
const words = new Set(WORDS.flatMap((w) => ENDINGS.map((e) => squeeze(w + e))));

/** true when the line may be shown to other players */
export const fitWords = (raw: string): boolean => {
  const flat = plain(raw);
  const tokens = flat.split(/[^a-z]+/).filter((t) => t);
  // "f u c k": single letters in a row are read as one word
  const spelled: string[] = [];
  let run = '';
  for (const t of tokens) {
    if (t.length === 1) run += t;
    else {
      if (run.length > 1) spelled.push(run);
      run = '';
    }
  }
  if (run.length > 1) spelled.push(run);
  for (const t of [...tokens, ...spelled]) if (words.has(squeeze(t))) return false;
  const joined = trim(tokens.join(''));
  return !anywhere.some((w) => joined.includes(w));
};
