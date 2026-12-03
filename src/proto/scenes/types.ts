// What every place must paint for the rescue screen, and the fixed geometry it paints around.
// The picture is 360 x 640 units (drawn at twice that in pixels, so half units are real pixels).
import type { Ctx } from '../art/base';
export { GROUND, RACK, START, VH, VW, holeTop } from '../../game/rescue';

export type Pose = 'idle' | 'windup' | 'release' | 'cheer' | 'dismay';
export type Scene = {
  id: string;
  /** Everything behind the flying letter: sky, far layers, ground, the perch, and the post tower with its five dark openings. */
  back: (c: Ctx, t: number) => void;
  /** One pigeonhole, drawn over its opening: open (inviting), or shut with a postmark; `since` is seconds since it shut or reopened. */
  hole: (c: Ctx, i: number, open: boolean, since: number, t: number) => void;
  /** Dark foreground silhouettes at the bottom corners, drawn over the flight. Must leave the middle open. */
  front: (c: Ctx, t: number) => void;
  /** The courier in this place's dress, feet at x, y (he stands on the perch at START). */
  courier: (c: Ctx, x: number, y: number, pose: Pose, t: number) => void;
};
