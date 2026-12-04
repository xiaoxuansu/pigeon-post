// Chooses the game's store for a Reddit post: the post's own server (src/server/routes/pp.ts) instead of
// this browser. It is a module of its own, imported BEFORE the game in pigeon.ts, because the game opens its
// store the moment its module runs. Outside Reddit (a local preview of this build) the server does not
// answer, and the store steps back to the browser's own.
import { serveFromReddit } from '../proto/rescue/store';

serveFromReddit();
