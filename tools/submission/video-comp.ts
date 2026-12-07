// The video's compositor, injected into the game page by video.mjs: a 1920 x 1080 canvas that, every frame, draws the
// game's own canvas as a phone in the middle, with captions beside it in the game's pixel alphabet, and records itself
// with MediaRecorder (WebM). Nothing of the game is touched: it only reads the game canvas's pixels.
import { text7, width7 } from '../../src/proto/art/font7';
import { drawPhone } from './compose';

type Line = { s: string; scale: number; col: string };
type Look = { mode: 'live' | 'still' | 'end'; left: Line[]; right: Line[]; end?: Line[] };

const W = 1920;
const H = 1080;
const PH = 960; // the phone: the stage at 1.5 x
const PW = 540;
const PX = (W - PW) / 2;
const PY = (H - PH) / 2;
const BG = '#14161a';

const out = document.createElement('canvas');
out.width = W;
out.height = H;
out.style.cssText = 'position:fixed;left:0;top:0;width:192px;height:108px;opacity:0.01;pointer-events:none;z-index:-1';
document.body.appendChild(out);
const c = out.getContext('2d')!;
const game = document.getElementById('rescue') as HTMLCanvasElement;
const raf: (cb: FrameRequestCallback) => number = (window as unknown as { __cap?: { raf0: typeof requestAnimationFrame } }).__cap?.raf0 ?? requestAnimationFrame.bind(window);

const rec = {
  look: { mode: 'live', left: [], right: [] } as Look,
  still: null as ImageBitmap | null,
  cutAt: -1e9,
  frames: 0,
  chunks: [] as Blob[],
  blob: null as Blob | null,
  mr: null as MediaRecorder | null,
  mime: '',
  started: 0,
};

const block = (lines: Line[], x: number, align: 'left' | 'right') => {
  const gap = (l: Line) => l.scale * 7 + Math.max(10, l.scale * 4);
  const total = lines.reduce((a, l) => a + gap(l), 0);
  let y = Math.round(H / 2 - total / 2);
  for (const l of lines) {
    if (l.s) text7(c, l.s, x, y, l.col, l.scale, align);
    y += gap(l);
  }
};

const paint = () => {
  c.fillStyle = BG;
  c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, H * 0.5, H * 0.2, W / 2, H * 0.5, W * 0.6);
  g.addColorStop(0, 'rgba(255,255,255,0.03)');
  g.addColorStop(1, 'rgba(0,0,0,0.32)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  const L = rec.look;
  c.imageSmoothingEnabled = false;
  {
    const src = L.mode === 'still' && rec.still ? rec.still : game;
    drawPhone(c, src, PX, PY, PW, PH, false);
    c.imageSmoothingEnabled = false;
    block(L.left, PX - 76, 'right');
    block(L.right, PX + PW + 76, 'left');
  }
  // a short dip at each cut, so a change of place reads as a cut and not a jump
  const k = 1 - (performance.now() - rec.cutAt) / 280;
  if (k > 0) {
    c.fillStyle = `rgba(10,9,14,${(0.85 * k).toFixed(3)})`;
    c.fillRect(0, 0, W, H);
  }
};
const endBlock = () => {
  // the end card's lines are centred one by one
  const lines = rec.look.end ?? [];
  c.fillStyle = BG;
  c.fillRect(0, 0, W, H);
  const gap = (l: Line) => l.scale * 7 + Math.max(16, l.scale * 6);
  const total = lines.reduce((a, l) => a + gap(l), 0);
  let y = Math.round(H / 2 - total / 2);
  c.imageSmoothingEnabled = false;
  for (const l of lines) {
    text7(c, l.s, W / 2, y, l.col, l.scale, 'center');
    y += gap(l);
  }
};
let lastPaint = 0;
const loop = () => {
  // painted at 30 frames a second (the stream's rate), not at the display's 60: half the work beside the game
  const now = performance.now();
  if (now - lastPaint < 30) { raf(loop); return; }
  lastPaint = now;
  if (rec.look.mode === 'end') endBlock();
  else paint();
  rec.frames++;
  raf(loop);
};
raf(loop);

const api = {
  set: (look: Look, cut = false) => {
    rec.look = look;
    if (cut) rec.cutAt = performance.now();
  },
  cut: () => { rec.cutAt = performance.now(); },
  grabStill: async () => { rec.still = await createImageBitmap(game); return true; },
  setStill: (url: string) =>
    new Promise<boolean>((res) => {
      const im = new Image();
      im.onload = () => { void createImageBitmap(im).then((b) => { rec.still = b; res(true); }); };
      im.onerror = () => res(false);
      im.src = url;
    }),
  start: (bps = 8_000_000) => {
    const stream = out.captureStream(30);
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    rec.mime = types.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
    rec.chunks = [];
    rec.blob = null;
    rec.mr = new MediaRecorder(stream, { mimeType: rec.mime, videoBitsPerSecond: bps });
    rec.mr.ondataavailable = (e) => { if (e.data.size) rec.chunks.push(e.data); };
    rec.mr.start(1000);
    rec.started = performance.now();
    rec.frames = 0;
    return rec.mime;
  },
  elapsed: () => (performance.now() - rec.started) / 1000,
  stop: () =>
    new Promise<{ size: number; mime: string; frames: number; secs: number }>((res) => {
      const mr = rec.mr!;
      const secs = (performance.now() - rec.started) / 1000;
      mr.onstop = () => {
        rec.blob = new Blob(rec.chunks, { type: rec.mime });
        res({ size: rec.blob.size, mime: rec.mime, frames: rec.frames, secs });
      };
      mr.stop();
    }),
  /** a slice of the recording as base64, for the kit to pull over CDP */
  read: (from: number, len: number) =>
    new Promise<string>((res) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result).split(',')[1] ?? '');
      fr.readAsDataURL(rec.blob!.slice(from, from + len));
    }),
  width7,
};
Object.assign(window, { __rec: api });
