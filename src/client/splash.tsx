import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export const Splash = () => {
  return (
    <div className="splash">
      <div className="brand">
        SECOND GUESS<em>.</em>
      </div>
      <p className="tagline">
        A tiny daily puzzle. The rules may lie. Your first instinct definitely
        will.
      </p>
      <button
        className="play"
        onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
      >
        Play today’s twist
      </button>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
