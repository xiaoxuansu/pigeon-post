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
  const hold = (e: Event): void => e.stopPropagation();
  let asked = 0; // when the post was last asked to open full size, in ms; 0 = never
  /** Play right here in the small window: the way out when Reddit does not open the post full size. */
  const playHere = (): void => {
    window.removeEventListener('pointerdown', hold, { capture: true });
    window.removeEventListener('click', open, { capture: true });
    document.documentElement.classList.remove('in-feed');
    document.documentElement.classList.add('inline-play'); // still inline: the style sheet leaves swipes and wheels to Reddit's feed
    window.dispatchEvent(new Event('pigeon:play-here')); // the game starts over as an opened post (first visit: Chang'an)
  };
  const open = (e: MouseEvent): void => {
    e.stopPropagation();
    // a second tap means the player is still looking at the small card: the first request opened nothing
    if (asked > 0 && performance.now() - asked > 400) return playHere();
    asked = performance.now();
    try {
      requestExpandedMode(e, 'game');
      // when the post does open full size this small window loses the focus; if it still has it, nothing opened
      window.setTimeout(() => {
        if (document.documentElement.classList.contains('in-feed') && document.hasFocus()) playHere();
      }, 900);
    } catch (err) {
      console.error('pigeon post: could not open full size, playing in the post', err);
      playHere();
    }
  };
  // keep the tap from the game while the post is small, so nothing is played by accident
  window.addEventListener('pointerdown', hold, { capture: true });
  window.addEventListener('click', open, { capture: true });
}
