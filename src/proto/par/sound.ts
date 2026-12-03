// Every sound in Par Avion, made here from oscillators and noise: no files, nothing fetched.
// Nothing plays until the first touch (browsers require it), and the mute choice is remembered.

const KEY = 'par-avion.mute';
let ac: AudioContext | null = null;
let out: GainNode | null = null;
let hiss: AudioBuffer | null = null;
let muted = false;
try {
  muted = localStorage.getItem(KEY) === '1';
} catch {
  // no storage here: sound starts on, and nothing breaks
}

export const isMuted = (): boolean => muted;
export const setMuted = (m: boolean): void => {
  muted = m;
  if (out && ac) out.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.02);
  try {
    localStorage.setItem(KEY, m ? '1' : '0');
  } catch {
    // see above
  }
};
/** Call from a touch or a click: makes the audio context, or wakes it. Safe to call every time. */
export const unlock = (): void => {
  // a test browser with no window must stay silent: it would play through the owner's speakers
  if (/HeadlessChrome/.test(navigator.userAgent)) return;
  try {
    if (!ac) {
      ac = new AudioContext();
      out = ac.createGain();
      out.gain.value = muted ? 0 : 0.9;
      out.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 1.5);
      hiss = ac.createBuffer(1, n, ac.sampleRate);
      const d = hiss.getChannelData(0);
      let s = 22222;
      for (let i = 0; i < n; i++) {
        s = (s * 16807) % 2147483647;
        d[i] = (s / 2147483647) * 2 - 1;
      }
    }
    if (ac.state === 'suspended') void ac.resume();
  } catch {
    ac = null; // no audio on this device: the game is the same without it
  }
};
/** How many sounds have been started since the page opened (for the test hooks). */
let played = 0;
export const soundCount = (): number => played;
export const audioState = (): string => (ac ? ac.state : 'none');

type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth';
/** One note: a pitch that glides from f0 to f1 over `dur` seconds, with a quick attack and a falling tail. */
const tone = (wave: Wave, f0: number, f1: number, dur: number, vol: number, delay = 0): void => {
  if (!ac || !out || muted) return;
  played++;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = wave;
  o.frequency.setValueAtTime(Math.max(20, f0), t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.012, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.03);
};
/** A breath of filtered noise whose colour glides from f0 to f1. */
const rush = (kind: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, delay = 0, q = 1.2): void => {
  if (!ac || !out || !hiss || muted) return;
  played++;
  const t = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = hiss;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = kind;
  f.Q.value = q;
  f.frequency.setValueAtTime(Math.max(30, f0), t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.03, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t, (played * 0.137) % 1);
  src.stop(t + dur + 0.03);
};
const buzz = (ms: number | number[]): void => {
  if (muted) return;
  try {
    if ('vibrate' in navigator) navigator.vibrate(ms);
  } catch {
    // no motor here
  }
};

export type PlaceId = 'tang' | 'sea' | 'moon';
export type Ground = 'rock' | 'soft' | 'cloth' | 'under';

export const sfx = {
  /** a button, a bag tile */
  tap: (): void => {
    tone('triangle', 620, 880, 0.06, 0.12);
    buzz(6);
  },
  /** not allowed, or not a throw */
  nope: (): void => {
    tone('square', 210, 150, 0.1, 0.06);
    tone('square', 160, 120, 0.12, 0.06, 0.09);
  },
  /** the band stretching: one tick each time the pull passes a notch, higher as it tightens */
  stretch: (power: number): void => {
    tone('triangle', 180 + power * 520, 170 + power * 500, 0.035, 0.07 + power * 0.05);
    if (power >= 0.999) {
      tone('square', 1320, 1320, 0.03, 0.05, 0.02);
      buzz(10);
    }
  },
  /** let go: the band snaps and the mail leaves, then the sound of what it flies through for as long as it flies */
  release: (power: number, place: PlaceId, seconds: number): void => {
    tone('triangle', 240 + power * 160, 90, 0.11, 0.16);
    const d = Math.max(0.15, Math.min(1.3, seconds));
    if (place === 'tang') rush('bandpass', 1500 + power * 900, 420, d, 0.05 + power * 0.1, 0, 0.8);
    else if (place === 'sea') {
      rush('lowpass', 700, 160, d, 0.16 + power * 0.1);
      for (let i = 0; i < 4; i++) tone('sine', 380 + i * 90, 760 + i * 120, 0.05, 0.05, 0.05 + i * 0.07 * d);
    } else tone('sine', 1480, 1480, 0.05, 0.03, 0.02); // no air on the Moon: only the suit radio clicks
    buzz(8);
  },
  /** it hit something: a knock on rock, a pat in sand or dust, a soft slap on cloth, a tok under a ledge */
  land: (ground: Ground, place: PlaceId, hard = 0.5): void => {
    const v = 0.1 + hard * 0.16;
    if (place === 'moon') {
      // heard through the boots, not the air
      tone('sine', ground === 'rock' ? 120 : 74, 46, 0.16, v * 1.4);
    } else if (ground === 'rock') {
      tone('sine', place === 'sea' ? 150 : 210, 70, 0.1, v * 1.3);
      rush('highpass', 1800, 900, 0.04, place === 'sea' ? 0.03 : v * 0.6);
    } else if (ground === 'cloth') rush('lowpass', 520, 140, 0.2, v * 1.5);
    else if (ground === 'under') {
      tone('sine', 330, 190, 0.08, v);
      for (let i = 0; i < 3; i++) tone('sine', 520 + i * 140, 900 + i * 160, 0.045, 0.05, 0.06 + i * 0.05);
    } else rush('lowpass', place === 'sea' ? 300 : 620, 110, 0.14, v * 1.5);
    buzz(12);
  },
  /** a bounce on the way: small, and bright only for a capsule */
  bounce: (lively: boolean, place: PlaceId): void => {
    if (lively) tone('sine', 880, 660, 0.09, place === 'moon' ? 0.07 : 0.1);
    else tone('sine', place === 'moon' ? 110 : 190, 80, 0.06, 0.07);
  },
  stamp: (): void => {
    tone('sine', 1319, 1319, 0.22, 0.14);
    tone('sine', 1760, 1760, 0.4, 0.14, 0.09);
    tone('triangle', 2637, 2637, 0.3, 0.05, 0.16);
    buzz([10, 30, 10]);
  },
  /** the mail is about to go in: a held breath that rises */
  near: (): void => {
    tone('sine', 420, 980, 0.3, 0.07);
  },
  /** delivered: the jar swallows, then a short tune in the voice of the place */
  win: (place: PlaceId, grand: boolean): void => {
    tone('sine', 300, 110, 0.16, 0.22);
    const tunes: Record<PlaceId, { w: Wave; n: number[] }> = {
      tang: { w: 'triangle', n: [523, 587, 784, 880, 1047] },
      sea: { w: 'sine', n: [392, 494, 587, 784, 988] },
      moon: { w: 'square', n: [440, 660, 880, 660, 1320] },
    };
    const k = tunes[place];
    k.n.forEach((f, i) => {
      tone(k.w, f, f, i === k.n.length - 1 ? 0.5 : 0.16, place === 'moon' ? 0.05 : 0.13, 0.2 + i * 0.1);
      if (place === 'sea') tone('sine', f * 2, f * 2.02, 0.12, 0.03, 0.2 + i * 0.1);
    });
    if (grand) [1568, 2093, 2637].forEach((f, i) => tone('sine', f, f, 0.5, 0.06, 0.75 + i * 0.08));
    buzz([20, 40, 30, 40, 60]);
  },
  /** lost: each place takes the mail in its own voice */
  lose: (kind: 'goose' | 'fish' | 'star' | 'pit'): void => {
    if (kind === 'goose') {
      tone('sawtooth', 410, 300, 0.13, 0.1, 0.15);
      tone('sawtooth', 360, 250, 0.2, 0.1, 0.34);
    } else if (kind === 'fish') {
      tone('sine', 420, 110, 0.22, 0.2, 0.2);
      for (let i = 0; i < 4; i++) tone('sine', 500 + i * 120, 900 + i * 150, 0.05, 0.05, 0.45 + i * 0.08);
    } else if (kind === 'star') {
      tone('sine', 900, 2600, 0.7, 0.05);
      tone('sine', 2637, 2637, 0.5, 0.05, 0.75);
    } else tone('sine', 520, 60, 1.1, 0.12);
    buzz(30);
  },
  /** the bag is empty, or nothing left can reach the jar */
  out: (): void => {
    tone('triangle', 392, 392, 0.16, 0.12);
    tone('triangle', 311, 311, 0.16, 0.12, 0.17);
    tone('triangle', 233, 220, 0.4, 0.12, 0.34);
  },
  /** the courier's wings on the way to the mail */
  flap: (place: PlaceId): void => {
    if (place === 'moon') return;
    rush('bandpass', place === 'sea' ? 300 : 900, place === 'sea' ? 200 : 500, 0.05, 0.035);
  },
};
