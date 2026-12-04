// Pigeon Post inside a Reddit post. The game itself is src/proto/rescue.ts; this file only fits it to the post.
import './pigeon.css';
import { getWebViewMode, requestExpandedMode } from '@devvit/web/client';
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
  document.documentElement.classList.add('in-feed');
  // keep the tap from the game while the post is small, so nothing is played by accident
  window.addEventListener('pointerdown', (e) => e.stopPropagation(), { capture: true });
  window.addEventListener('click', (e) => {
    e.stopPropagation();
    requestExpandedMode(e, 'game');
  }, { capture: true });
}
