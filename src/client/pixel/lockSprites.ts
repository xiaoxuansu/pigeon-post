import type { Palette, PixelArt } from './PixelSprite';

/** Warm toybox palette — outline is darker than every body color. */
export const LOCK_PAL: Palette = {
  k: '#2f2318', // outline / darkest
  g: '#f4b942', // gold
  G: '#c3872c', // gold shade
  h: '#ffdd87', // gold highlight
  s: '#aab4c0', // steel
  S: '#6f7b89', // steel shade
  w: '#fff6e8', // eye white
  p: '#241a10', // pupil / dark interior
  r: '#e4573d', // tongue
  o: '#b5793f', // wood
  O: '#8a5629', // wood shade
  n: '#6d4320', // wood seam
  t: '#cd7146', // terracotta
  T: '#a4552f', // terracotta shade
  l: '#55a357', // leaf
  L: '#2f7a3c', // leaf shade
  m: '#d9b36f', // mat
  M: '#a07543', // mat shade
  e: '#5a4632', // mat underside
  E: '#3f3122', // mat underside shade
  v: '#b9a7e2', // sock
  V: '#8d77c4', // sock shade
};

const grid = (rows: string[]): PixelArt => {
  const w = rows[0]?.length ?? 0;
  for (const r of rows) {
    if (r.length !== w) console.warn(`pixel row width ${r.length} != ${w}: "${r}"`);
  }
  return rows;
};

/* ---------------- Padlock (18 wide) ---------------- */

const SHACKLE_CLOSED = [
  '....kkkkkkkkkk....',
  '...kssssssssssk...',
  '...ksskkkkkkssk...',
  '...kssk....kssk...',
  '...kssk....kssk...',
  '...kssk....kssk...',
];

const SHACKLE_OPEN = [
  '....kkkkkkkkkk....',
  '...kssssssssssk...',
  '...ksskkkkkkssk...',
  '...kssk....kssk...',
  '...kssk...........',
  '...kssk...........',
];

const BODY_TOP = [
  '.kkkkkkkkkkkkkkkk.',
  'khhhhhhhhgggggggGk',
  'khgggggggggggggGGk',
  'khgggggggggggggGGk',
];

const PLAIN = 'khgggggggggggggGGk';

const EYES_OPEN = [
  'khgwwwwggggwwwwGGk',
  'khgwppwggggwppwGGk',
  'khgwppwggggwppwGGk',
  'khgwwwwggggwwwwGGk',
];

const EYES_BLINK = [PLAIN, PLAIN, 'khgkkkkggggkkkkGGk', PLAIN];

const EYES_HAPPY = ['khggkkggggggkkgGGk', 'khgkggkggggkggkGGk', PLAIN, PLAIN];

const EYES_WIDE = [
  'khgwwwwggggwwwwGGk',
  'khgwwwwggggwwwwGGk',
  'khgwppwggggwppwGGk',
  'khgwwwwggggwwwwGGk',
];

/** Keyhole nose + small friendly smile. */
const MOUTH_SMIRK = [
  'khggggggppgggggGGk',
  'khggggggppgggggGGk',
  'khgggggggggggggGGk',
  'khgggkggggggkggGGk',
  'khggggkkkkkkgggGGk',
];

/** Open laughing grin with tongue. */
const MOUTH_GRIN = [
  'khggggkkkkkkgggGGk',
  'khggggkppppkgggGGk',
  'khggggkpprrkgggGGk',
  'khggggkkkkkkgggGGk',
  PLAIN,
];

/** Small shocked "o". */
const MOUTH_O = [PLAIN, 'khgggggkppkggggGGk', 'khgggggkppkggggGGk', PLAIN, PLAIN];

const BODY_BOTTOM = [PLAIN, 'kGGGGGGGGGGGGGGGGk', '.kkkkkkkkkkkkkkkk.'];

const padlock = (shackle: string[], eyes: string[], mouth: string[]): PixelArt =>
  grid([...shackle, ...BODY_TOP, ...eyes, PLAIN, ...mouth, ...BODY_BOTTOM]);

export const PADLOCK = {
  idle: padlock(SHACKLE_CLOSED, EYES_OPEN, MOUTH_SMIRK),
  blink: padlock(SHACKLE_CLOSED, EYES_BLINK, MOUTH_SMIRK),
  taunt: padlock(SHACKLE_CLOSED, EYES_HAPPY, MOUTH_GRIN),
  shock: padlock(SHACKLE_OPEN, EYES_WIDE, MOUTH_O),
};

/* ---------------- Chest (32 wide: lid 7 + base 14) ---------------- */

const WOOD = 'koooooosSoooooooooooooosSoooooOk';

export const CHEST_LID = grid([
  '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
  WOOD,
  WOOD,
  WOOD,
  WOOD,
  'kOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOk',
  '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
]);

export const CHEST_BASE = grid([
  '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
  'kppppppppppppppppppppppppppppppk',
  'knnnnnnsSnnnnnnnnnnnnnnsSnnnnnnk',
  WOOD,
  WOOD,
  WOOD,
  WOOD,
  WOOD,
  WOOD,
  WOOD,
  WOOD,
  WOOD,
  'kOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOk',
  '.kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk.',
]);

/* ---------------- Welcome mat (28 x 10) ---------------- */

const MAT_STRIPE = 'kmmMMMMMMMMMMMMMMMMMMMMMMmmk';

export const MAT_FRONT = grid([
  '.kkkkkkkkkkkkkkkkkkkkkkkkkk.',
  'kmmmmmmmmmmmmmmmmmmmmmmmmmMk',
  MAT_STRIPE,
  'kmmmmmmmmmkmmkmmkkkmmmmmmmmk',
  'kmmmmmmmmmkkkkmmmkmmmmmmmmmk',
  'kmmmmmmmmmkmmkmmmkmmmmmmmmmk',
  'kmmmmmmmmmkmmkmmkkkmmmmmmmmk',
  MAT_STRIPE,
  'kMMMMMMMMMMMMMMMMMMMMMMMMMMk',
  '.kkkkkkkkkkkkkkkkkkkkkkkkkk.',
]);

const UNDER = 'keeeeeEeeeeeeeEeeeeeeEeeeeek';

export const MAT_BACK = grid([
  '.kkkkkkkkkkkkkkkkkkkkkkkkkk.',
  'keeeeeeeeeeeeeeeeeeeeeeeeeek',
  UNDER,
  'keeeeeeeeeeeeeeeeeeeeeeeeeek',
  UNDER,
  'keeeeeeeeeeeeeeeeeeeeeeeeeek',
  UNDER,
  'keeeeeeeeeeeeeeeeeeeeeeeeeek',
  'kEEEEEEEEEEEEEEEEEEEEEEEEEEk',
  '.kkkkkkkkkkkkkkkkkkkkkkkkkk.',
]);

/* ---------------- Sock (12 x 14) ---------------- */

export const SOCK = grid([
  '...kkkk.....',
  '..kvvvvk....',
  '..kvVvvk....',
  '..kvvvvk....',
  '..kvvvvk....',
  '..kvvvvk....',
  '.kvvvvvk....',
  'kvvvvvvk....',
  'kvvvvvvvk...',
  'kvvvvvvvvk..',
  '.kvvvvvvvk..',
  '..kvvvvvVk..',
  '...kvvvvk...',
  '....kkkk....',
]);

/* ---------------- Potted plant (20 x 20) ---------------- */

export const PLANT = grid([
  '....kkk....kkk......',
  '...klllk..klllk.....',
  '...klllkkkklllk.....',
  '..kllllllllllllk....',
  '..kllllllLllllLk....',
  '..kllllllllllllk....',
  '...kllllllllllk.....',
  '....kkkllllkkk......',
  '.......kLLk.........',
  '.......kLLk.........',
  '....kkkkkkkkkkkk....',
  '...kttttttttttttk...',
  '...ktttttttttttTk...',
  '...kkkkkkkkkkkkkk...',
  '....kttttttttttk....',
  '....ktttttttttTk....',
  '....ktttttttttTk....',
  '.....ktttttttTk.....',
  '.....kTTTTTTTTk.....',
  '......kkkkkkkk......',
]);

/* ---------------- Key glyph (10 x 5, single color 'K') ---------------- */

export const KEY = grid([
  '.KK.......',
  'K..KKKKKKK',
  'K..KKKKKKK',
  '.KK....K.K',
  '.......K.K',
]);
