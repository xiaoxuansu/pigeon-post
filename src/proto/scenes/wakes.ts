// Every place's Living Postcard additions, by the map's id in the rules: for the tests and the specimen page.
import type { Wake } from './wake';
import { wake as earth } from './changanWake';
import { wake as moon } from './moonWake';
import { wake as sea } from './lagoonWake';
import { wake as orbit } from './starringWake';
import { wake as steam } from './steamWake';
import { wake as atlantis } from './atlantisWake';
import { wake as beat } from './beatWake';

export const WAKES: Partial<Record<string, Wake>> = { earth, moon, sea, orbit, steam, atlantis, beat };
