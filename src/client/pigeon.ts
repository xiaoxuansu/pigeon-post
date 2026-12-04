// Pigeon Post inside a Reddit post. The game itself is src/proto/rescue.ts; this file only fits it to the post.
import './pigeon.css';
import { getWebViewMode, requestExpandedMode } from '@devvit/web/client';
import './pigeon-store'; // first: the game opens its store as its module runs
import '../proto/rescue';

/** In the feed the post is a small window: the game shows its opening loop there, and one tap opens it full size. */
const inFeed = (): boolean => {
  try {
    return getWebViewMode() === 'inline';
  } catch {
    return false; // not on Reddit (a local preview): play right here
  }
};

if (inFeed()) {
  // the game reads this mark (src/proto/rescue.ts): it then shows the feed card (today's place moving, its day and
  // name, TAP TO PLAY) and plays nothing; the style sheet hides everything but the picture
  document.documentElement.classList.add('in-feed');
  window.dispatchEvent(new Event('resize'));
  // keep the tap from the game while the post is small, so nothing is played by accident
  window.addEventListener('pointerdown', (e) => e.stopPropagation(), { capture: true });
  window.addEventListener('click', (e) => {
    e.stopPropagation();
    requestExpandedMode(e, 'game');
  }, { capture: true });
}
