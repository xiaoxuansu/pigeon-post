// What every place must paint for the rescue screen, and the fixed geometry it paints around.
// The picture is 360 x 640 units (drawn at twice that in pixels, so half units are real pixels).
import type { Ctx } from '../art/base';
export { GROUND, RACK, RING, START, VH, VW, holeTop } from '../../game/rescue';

export type Pose = 'idle' | 'windup' | 'release' | 'cheer' | 'dismay';

/**
 * THE LIVING POSTCARD: what the day's players have made of the place together, as every painter is handed it.
 *   level   the day's community level, 0 to 5 (the day's shared letters on its frozen ladder; the names of the five
 *           levels of each place are GOALS[world].levels in src/game/rescueCommunity.ts)
 *   lights  the player's OWN letters in the day's post office, 0 to 10: one far light for each, so one's own part is seen
 * THE RULES OF PAINTING IT. Level 0 with no lights is today's painting EXACTLY (it is the default: a painter that
 * ignores this argument is unchanged). Levels only ADD. Nothing near a target and nothing in the letter's corridor;
 * no new colour that reads as an open window or a lit hatch; on Chang'an's tower a lit window means "open", so the
 * tower's own windows are never lit as decoration. The page changes these two numbers only BETWEEN rounds (on the
 * cover and at the result), never while a round is in play, so nothing here may move a throw or be mistaken for one.
 * `still` (left out: false) is true while a round is in play: whatever a level adds that moves (a wheel turning,
 * dancers) then stands in one fixed pose, and moves only on the cover and on the card.
 */
export type Community = { level: number; lights: number; still?: boolean };
/** nobody yet: today's painting as it is */
export const ASLEEP: Community = { level: 0, lights: 0 };
export type Scene = {
  id: string;
  /**
   * Everything behind the flying letter: sky, far layers, ground, the perch, and the post tower with its five dark openings.
   * `community` (left out: ASLEEP) is what the day's players have woken; see Community.
   */
  back: (c: Ctx, t: number, community?: Community) => void;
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
  /** Space behind everything: sky, nebula, far relics, the planet's edge. Nothing here turns. `community` (left out: ASLEEP): see Community. */
  back: (c: Ctx, t: number, community?: Community) => void;
  /** The wheel itself (hub, spokes, rim, lit windows) turned by `angle` radians, with five dark sockets where the hatches sit. */
  ring: (c: Ctx, angle: number, t: number) => void;
  /** One hatch, centred at x, y on the rim; `facing` is the angle from the hub to it. Open (lit, inviting) or shut with a postmark. */
  hatch: (c: Ctx, i: number, x: number, y: number, facing: number, open: boolean, since: number, t: number) => void;
  /** Dark silhouettes at the bottom corners, over the flight. */
  front: (c: Ctx, t: number) => void;
  /** The courier floating, his feet about at x, y. */
  courier: (c: Ctx, x: number, y: number, pose: Pose, t: number) => void;
};
