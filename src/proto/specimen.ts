// A specimen sheet: every drawn thing on a plain ground, so it can be put
// beside its locked reference picture. Used by tools/artcheck.mjs only.
import { PAL, R, VH, VW, text } from './art/base';
import type { Ctx } from './art/base';
import { paintHorse, paintJar, paintKite, paintLetter, paintPigeon } from './art/cast';
import type { PigeonPose } from './art/cast';
import { banner, brackets, column, lantern, lycheeTree, peonies, roof } from './art/world';

const pose = (x: number, y: number, o: Partial<PigeonPose>): PigeonPose => ({
  x, y, facing: 1, squash: 0, lean: 0, phase: 0, moving: false, grounded: true, mounted: false, charging: false, kite: false, climbing: false, ...o,
});

export const paintSpecimen = (c: Ctx, t: number) => {
  R(c, 0, 0, VW, VH, '#2a2e36');
  const label = (s: string, x: number, y: number) => text(c, s, x, y, '#8a93a3');
  // row 1: the courier
  label('COURIER: IDLE, RUN X4, JUMP, FALL, LAND, CLIMB, WIND-UP LETTER, WIND-UP KITE, FACING LEFT', 8, 6);
  const y1 = 56;
  R(c, 0, y1, VW, 1, '#3a3f48');
  paintPigeon(c, pose(24, y1, {}));
  for (let i = 0; i < 4; i++) paintPigeon(c, pose(64 + i * 36, y1, { moving: true, phase: i / 4, lean: 0.7 }));
  paintPigeon(c, pose(216, y1 - 14, { grounded: false, squash: 0.2 }));
  paintPigeon(c, pose(252, y1 - 8, { grounded: false, squash: 0.08 }));
  paintPigeon(c, pose(288, y1, { squash: -0.28 }));
  paintPigeon(c, pose(324, y1 - 4, { climbing: true, phase: 0.3, grounded: false }));
  paintPigeon(c, pose(368, y1, { charging: true }));
  paintPigeon(c, pose(412, y1, { charging: true, kite: true }));
  paintPigeon(c, pose(456, y1, { facing: -1 }));
  paintPigeon(c, pose(492, y1, { facing: -1, moving: true, phase: 0.25, lean: -0.7 }));
  // row 2: the horse
  label('RELAY HORSE: STAND, GALLOP X4, JUMP, MOUNTED GALLOP, MOUNTED WIND-UP', 8, 66);
  const y2 = 126;
  R(c, 0, y2, VW, 1, '#3a3f48');
  paintHorse(c, 32, y2, 1, 0, 0, true);
  for (let i = 0; i < 4; i++) paintHorse(c, 96 + i * 64, y2, 1, i / 4, 20, true);
  paintHorse(c, 352, y2 - 16, 1, 0.2, 20, false);
  paintHorse(c, 424, y2, 1, 0.3, 20, true);
  paintPigeon(c, pose(422, y2 - 21, { mounted: true, lean: 0.3 }));
  paintHorse(c, 496, y2, 1, 0.6, 20, true);
  paintPigeon(c, pose(494, y2 - 21, { mounted: true, charging: true }));
  paintHorse(c, 580, y2, -1, 0.1, 20, true);
  // row 3: letterbox moods and things thrown
  label('LETTERBOX: WAITING, BLINK, FED, CHEWING · LETTER X2 · KITE, SMALL KITE · LANTERN · PEONIES · BANNERS', 8, 138);
  const y3 = 180;
  R(c, 0, y3, VW, 1, '#3a3f48');
  paintJar(c, 16, y3 - 16, false, 0, false, t);
  paintJar(c, 48, y3 - 16, false, 0, true, t);
  paintJar(c, 80, y3 - 16, true, 0, false, t);
  paintJar(c, 112, y3 - 16, true, 0.1, false, t);
  paintLetter(c, 160, y3 - 10, 0);
  paintLetter(c, 184, y3 - 10, 1.57);
  paintKite(c, 220, y3 - 22, t);
  paintKite(c, 250, y3 - 18, t, true);
  lantern(c, 280, y3 - 18, null);
  peonies(c, 310, y3);
  banner(c, 344, y3 - 22, PAL.jade);
  banner(c, 354, y3 - 22, PAL.blue);
  // row 4: architecture and plants
  label('LYCHEE TREES · ROOF, BRACKETS, COLUMNS', 8, 190);
  const y4 = 330;
  R(c, 0, y4, VW, 1, '#3a3f48');
  lycheeTree(c, 40, y4, 3);
  lycheeTree(c, 110, y4, 8);
  roof(c, 200, y4 - 110, 220, 24);
  brackets(c, 206, y4 - 84, 208);
  for (let i = 0; i < 4; i++) column(c, 212 + i * 64, y4 - 74, 74, 6);
  roof(c, 470, y4 - 60, 140, 13, true);
  brackets(c, 476, y4 - 45, 128, true);
};
