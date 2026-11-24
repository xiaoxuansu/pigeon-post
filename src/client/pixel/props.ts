import type { PixelArt } from './PixelSprite';

const grid = (rows: string[]): PixelArt => {
  const w = rows[0]?.length ?? 0;
  for (const r of rows) {
    if (r.length !== w) console.warn(`pixel row width ${r.length} != ${w}: "${r}"`);
  }
  return rows;
};

/* ---------------- Elephant (24 x 17, facing right) ---------------- */

export const ELEPHANT = grid([
  '..............kkkkkk....',
  '..kkkkkkkkkkkkaaaaaakk..',
  '.kaaaaaaaaaaaaaaaaaaaaak',
  '.kaaaaaaaaaakAAAAkawwpak',
  '.kaaaaaaaaaakAAAAkawwpak',
  '.kaaaaaaaaaakAAAAkaaaaak',
  '.kaaaaaaaaaaakAAkaqqaaak',
  '.kaaaaaaaaaaaakkaaaaaaak',
  '.kaaaaaaaaaaaaaaaaaakaak',
  '.kaaaaaaaaaaaaaaaaaakaak',
  '.kAaaaaaaaaaaaaaaaaakaak',
  '..kkaaaakkkkkkaaaakkkaak',
  '...kaaaak....kaaaak.kaak',
  '...kaaaak....kaaaak.kaak',
  '...kAAAAk....kAAAAk.kaak',
  '...kkkkkk....kkkkkk.kaak',
  '...................kaak.',
  '...................kkkk.',
]);

/** Small elephant face for the fridge-tenant moment. */
export const ELEPHANT_MINI = grid([
  '....kkkkkk....',
  '...kaaaaaak...',
  '.kkaaaaaaaakk.',
  'kAAkawpawpaAAk',
  'kAAkaaaaaaaAAk',
  '.kkaaqqaqqaak.',
  '..kaaaaaaaak..',
  '...kaakkaak...',
  '......kaak....',
  '......kaak....',
  '......kkkk....',
]);

/* ---------------- Fridge (20 x 34) ---------------- */

const FRIDGE_HANDLE_ROW = 'kfssffffffffffffffFk';
const FRIDGE_PLAIN_ROW = 'kfffffffffffffffffFk';

export const FRIDGE = grid([
  '.kkkkkkkkkkkkkkkkkk.',
  'kffffffffffffffffFFk',
  FRIDGE_HANDLE_ROW,
  FRIDGE_HANDLE_ROW,
  'kfssfffkfffkffffffFk',
  FRIDGE_HANDLE_ROW,
  'kfssffffkkkfffffffFk',
  FRIDGE_HANDLE_ROW,
  FRIDGE_HANDLE_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  'kkkkkkkkkkkkkkkkkkkk',
  FRIDGE_HANDLE_ROW,
  FRIDGE_HANDLE_ROW,
  FRIDGE_HANDLE_ROW,
  FRIDGE_HANDLE_ROW,
  FRIDGE_HANDLE_ROW,
  FRIDGE_HANDLE_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  FRIDGE_PLAIN_ROW,
  'kFFFFFFFFFFFFFFFFFFk',
  '.kkkkkkkkkkkkkkkkkk.',
  '..kkk..........kkk..',
]);

/** Fridge with the door swung open: dark interior, two shelves. */
const FRIDGE_IN_PLAIN = 'kffppppppppppppppppk';
const FRIDGE_IN_SHELF = 'kffssssssssssssssssk';

const fridgeOpenRows: string[] = ['.kkkkkkkkkkkkkkkkkk.'];
for (let i = 0; i < 30; i++) {
  fridgeOpenRows.push(i === 9 || i === 19 ? FRIDGE_IN_SHELF : FRIDGE_IN_PLAIN);
}
fridgeOpenRows.push(
  'kFFFFFFFFFFFFFFFFFFk',
  '.kkkkkkkkkkkkkkkkkk.',
  '..kkk..........kkk..'
);

export const FRIDGE_OPEN = grid(fridgeOpenRows);

/* ----------------------------------------------------------------
   Red Herring — an orange cat (the name is also lying).
   Signature marks: permanently folded left ear, half-shut unimpressed
   eyes, and one lavender sock (yes, THAT sock) on the front paw.
   18 x 13, facing right.
----------------------------------------------------------------- */

export const CAT = grid([
  '..........kk......',
  '..kkkk...kcck.....',
  '..kcckk..kccck....',
  '.kcccckkkcccck....',
  '.kcccccccccck.....',
  '.kckkpccckkpck....',
  '.kccccckkcccck....',
  '.kcqqccccqqcck....',
  '.kccccccccccckkk..',
  '.kcccccccccckcck..',
  '.kccccccccccckkk..',
  '..kccccccccck.....',
  '..kvvk..kcck......',
  '..kkkk..kkkk......',
]);

/**
 * Herring staring, eyes wide open. The eye pixels use palette key 'X'
 * so a level can paint them any color it wants. He saw everything.
 */
export const CAT_STARE = CAT.map((row, i) =>
  i === 4 || i === 5 ? '.kcXXccccXXcck....' : row
);

/* ---------------- Fish (10 x 5) ---------------- */

export const FISH = grid([
  '...kkk....',
  '..kbbbk.k.',
  '.kbwbbbkbk',
  '..kbbbk.k.',
  '...kkk....',
]);

/* ---------------- Log (22 x 6) ---------------- */

export const LOG = grid([
  '..kkkkkkkkkkkkkkkkkk..',
  '.koooooooooooooooooOk.',
  'knnkoooooooooooooooOk.',
  'knnkoooooooooooooooOk.',
  '.koooooooooooooooooOk.',
  '..kkkkkkkkkkkkkkkkkk..',
]);

/* ---------------- Lightbulb (16 x 20, off / on) ---------------- */

const bulb = (G1: string, G2: string, FIL: string): PixelArt =>
  grid([
    '.....kkkkkk.....',
    `...kk${G1}${G1}${G1}${G1}${G1}${G1}kk...`,
    `..k${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}k..`,
    `.k${G1}ww${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}k.`,
    `.k${G1}w${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G2}k.`,
    `.k${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G2}k.`,
    `.k${G1}${G1}${G1}${FIL}${G1}${G1}${FIL}${G1}${G1}${G1}${G1}${G2}k.`,
    `.k${G1}${G1}${G1}${G1}${FIL}${FIL}${G1}${G1}${G1}${G1}${G1}${G2}k.`,
    `.k${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G2}k.`,
    `..k${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G1}${G2}k..`,
    `...kk${G1}${G1}${G1}${G1}${G1}${G1}kk...`,
    `....kk${G1}${G1}${G1}${G1}kk....`,
    `.....k${G1}${G1}${G1}${G1}k.....`,
    '.....kkkkkk.....',
    '.....kssssk.....',
    '.....kSSSSk.....',
    '.....kssssk.....',
    '.....kSSSSk.....',
    '......kSSk......',
    '.......kk.......',
  ]);

export const BULB_OFF = bulb('u', 'U', 'S');
export const BULB_ON = bulb('y', 'Y', 'r');

/* ---------------- Cup (20 x 20) & ball (12 x 12) ---------------- */

export const CUP = grid([
  '...kkkkkkkkkkkkkk...',
  '...krrrrrrrrrrrrk...',
  '..krrwrrrrrrrrrRk...',
  '..krrwrrrrrrrrrRk...',
  '..krrwrrrrrrrrrRk...',
  '.krrrwrrrrrrrrrrRk..',
  '.krrrwrrrrrrrrrrRk..',
  '.krrrwrrrrrrrrrrRk..',
  '.krrrwrrrrrrrrrrRk..',
  '.krrrwrrrrrrrrrrRk..',
  '.krrrwrrrrrrrrrrRk..',
  'krrrrwrrrrrrrrrrrRk.',
  'krrrrwrrrrrrrrrrrRk.',
  'krrrrwrrrrrrrrrrrRk.',
  'krrrrwrrrrrrrrrrrRk.',
  'krrrrwrrrrrrrrrrrRk.',
  'krrrrwrrrrrrrrrrrRk.',
  'krrrrwrrrrrrrrrrrRk.',
  'kRRRRRRRRRRRRRRRRRk.',
  'kkkkkkkkkkkkkkkkkkk.',
]);

export const BALL = grid([
  '....kkkk....',
  '..kkggggkk..',
  '.kgghhgggGk.',
  '.kghhggggGk.',
  'kgghggggggGk',
  'kggggggggGGk',
  'kggggggggGGk',
  'kgggggggGGGk',
  '.kggggggGGk.',
  '.kgggGGGGGk.',
  '..kkGGGGkk..',
  '....kkkk....',
]);

/* ---------------- Plug (18 x 10) & socket (14 x 20) ---------------- */

export const PLUG = grid([
  '....kkkkkkkk......',
  '...krrrrrrrrk.....',
  '...krrrrrrrrkssssk',
  '...krrrrrrrrkssssk',
  'kkkkrrrrrrrrk.....',
  'kGGkrrrrrrrrk.....',
  '...krrrrrrrrkssssk',
  '...krrrrrrrrkssssk',
  '...kRRRRRRRRk.....',
  '....kkkkkkkk......',
]);

const SOCKET_PLAIN = 'kfffffffffffFk';
const SOCKET_SLOT = 'kffffkppkfffFk';

/** Wall socket with a tiny rocker switch (red = off, green = on). */
const socket = (ind: string): PixelArt =>
  grid([
    '.kkkkkkkkkkkk.',
    SOCKET_PLAIN,
    SOCKET_PLAIN,
    SOCKET_PLAIN,
    SOCKET_SLOT,
    SOCKET_SLOT,
    SOCKET_SLOT,
    SOCKET_SLOT,
    SOCKET_PLAIN,
    SOCKET_SLOT,
    SOCKET_SLOT,
    SOCKET_SLOT,
    SOCKET_SLOT,
    SOCKET_PLAIN,
    SOCKET_PLAIN,
    `kffffk${ind}${ind}kfffFk`,
    `kffffk${ind}${ind}kfffFk`,
    SOCKET_PLAIN,
    'kFFFFFFFFFFFFk',
    '.kkkkkkkkkkkk.',
  ]);

export const SOCKET_OFF = socket('r');
export const SOCKET_ON = socket('l');

/* ---------------- Hammer (18 x 14, head up) ---------------- */

export const HAMMER = grid([
  '....kkkkkkkkk.....',
  '...ksssssssssk....',
  '...kssssssssSSk...',
  '...kkkkkksskkkk...',
  '........kook......',
  '........kook......',
  '........kook......',
  '........kook......',
  '........kook......',
  '........kook......',
  '........kook......',
  '........kook......',
  '........koOk......',
  '........kkkk......',
]);

/* ---------------- Delivery drone (24 x 10, two rotor frames) ---------------- */

const droneBody = (blades: string): PixelArt =>
  grid([
    blades,
    '...kk..............kk...',
    '...kk..............kk...',
    '..kkkkkkkkkkkkkkkkkkkk..',
    '..kssssssssssssssssssk..',
    '..ksSswpsssssswpssSssk..',
    '..kssssssssssssssssssk..',
    '..kkkkkkkkkkkkkkkkkkkk..',
    '...........kk...........',
    '..........kssk..........',
  ]);

export const DRONE_A = droneBody('ssssssss........ssssssss');
export const DRONE_B = droneBody('.ssssss..........ssssss.');

/* ---------------- Fragile package (16 x 10, crack stages) ---------------- */

export const PACKAGE = grid([
  '.kkkkkkkkkkkkkk.',
  'kmmmmmmMMmmmmmmk',
  'kmmrmmmMMmmmmmmk',
  'kmmrmmmMMmmmmmmk',
  'kmmmmmmMMmmmmmmk',
  'kmmrmmmMMmmmmmmk',
  'kmmmmmmMMmmmmmmk',
  'kmmmmmmMMmmmmmmk',
  'kMMMMMMMMMMMMMMk',
  '.kkkkkkkkkkkkkk.',
]);

export const PACKAGE_CRACK1 = PACKAGE.map((row, i) =>
  i === 2 ? 'kmmrmmmMMmmmkmmk' : row
);

export const PACKAGE_CRACK2 = PACKAGE_CRACK1.map((row, i) =>
  i === 6 ? 'kmmkmmmMMmmmmkmk' : row
);

/* ---------------- Mailbox (18 x 21: idle / peek / chomp) ---------------- */

const MAILBOX_TOP = [
  '....kkkkkkkkkk....',
  '..kkbbbbbbbbbbkkr.',
  '.kbbbbbbbbbbbbbbkr',
];
const MAILBOX_BOTTOM = [
  '.kbbbbbbbbbbbbbbk.',
  '.kBbbbbbbbbbbbbBk.',
  '.kkkkkkkkkkkkkkkk.',
  '.......kook.......',
  '.......koOk.......',
  '.......kook.......',
  '.......koOk.......',
  '.......kook.......',
  '.......koOk.......',
  '.......kook.......',
  '......kkkkkk......',
];

export const MAILBOX = grid([
  ...MAILBOX_TOP,
  '.kbbbbbbbbbbbbbbk.',
  '.kbBBBBBBBBBBBBbk.',
  '.kbbbbbbbbbbbbbbk.',
  '.kbbbbbbbbbbbbbbk.',
  ...MAILBOX_BOTTOM,
]);

export const MAILBOX_PEEK = grid([
  ...MAILBOX_TOP,
  '.kbbwpbbbbbbwpbbk.',
  '.kbBBBBBBBBBBBBbk.',
  '.kbbbbbbbbbbbbbbk.',
  '.kbbbbbbbbbbbbbbk.',
  ...MAILBOX_BOTTOM,
]);

export const MAILBOX_CHOMP = grid([
  ...MAILBOX_TOP,
  '.kbbwpbbbbbbwpbbk.',
  '.kbkppppppppppkbk.',
  '.kbkppppppppppkbk.',
  '.kbkwwppppppwwkbk.',
  ...MAILBOX_BOTTOM,
]);

/* ---------------- Gift box (18 x 14) ---------------- */

const GIFT_BODY = '..kRrrrrggrrrrRk..';

export const GIFT = grid([
  '....kkkk..kkkk....',
  '...kghhgkkghhgk...',
  '....kkkggggkkk....',
  '..kkkkkkggkkkkkk..',
  '..krrrrrggrrrrrk..',
  '..krrrrrggrrrrrk..',
  '..kkkkkkggkkkkkk..',
  GIFT_BODY,
  GIFT_BODY,
  GIFT_BODY,
  GIFT_BODY,
  GIFT_BODY,
  '..kRRRRRggRRRRRk..',
  '..kkkkkkkkkkkkkk..',
]);

/* ---------------- Flower (12 x 9) ---------------- */

export const FLOWER = grid([
  '..kk.kk.kk..',
  '.kyykyykyyk.',
  '.kyyyyyyyyk.',
  '.kyygyyyyyk.',
  '..kyyyyyyk..',
  '...kkyykk...',
  '.....kLk....',
  '.....kLk....',
  '.....kLk....',
]);
