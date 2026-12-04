// What every place must paint for the rescue screen, and the fixed geometry it paints around.
// The picture is 360 x 640 units (drawn at twice that in pixels, so half units are real pixels).
import type { Ctx } from '../art/base';
export { GROUND, RACK, RING, START, VH, VW, holeTop } from '../../game/rescue';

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

/**
 * A place whose pigeonholes ride a turning ring (the Star Ring). The ring is centred at RING.x, RING.y with radius RING.r
 * (the circle the hatch centres lie on); the rules turn it, the scene only paints it at the angle it is given.
 */
export type RingScene = {
  id: string;
  /** Space behind everything: sky, nebula, far relics, the planet's edge. Nothing here turns. */
  back: (c: Ctx, t: number) => void;
  /** The wheel itself (hub, spokes, rim, lit windows) turned by `angle` radians, with five dark sockets where the hatches sit. */
  ring: (c: Ctx, angle: number, t: number) => void;
  /** One hatch, centred at x, y on the rim; `facing` is the angle from the hub to it. Open (lit, inviting) or shut with a postmark. */
  hatch: (c: Ctx, i: number, x: number, y: number, facing: number, open: boolean, since: number, t: number) => void;
  /** Dark silhouettes at the bottom corners, over the flight. */
  front: (c: Ctx, t: number) => void;
  /** The courier floating, his feet about at x, y. */
  courier: (c: Ctx, x: number, y: number, pose: Pose, t: number) => void;
};
