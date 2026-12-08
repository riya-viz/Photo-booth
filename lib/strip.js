// Canvas drawing + photo processing for the strip (browser only).
export const SCALE = 2, W = 460, PAD = 22, HW = (W - PAD * 2) / 2;
export const CH = Math.round(HW * 1.15), GAP = 14, FOOT = 74;
export const H = PAD + 4 * CH + 3 * GAP + FOOT;
const CAP_W = 240, CAP_H = Math.round(240 * CH / HW);

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function setupCanvas(cv) {
  cv.width = W * SCALE; cv.height = H * SCALE;
  const ctx = cv.getContext('2d');
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  return ctx;
}

function coverCrop(sw, sh, w, h) {
  const s = Math.max(w / sw, h / sh), cw = w / s, ch = h / s;
  return [(sw - cw) / 2, (sh - ch) / 2, cw, ch];
}

export function drawStrip(ctx, { imgs, meta, live, active, side, preview }) {
  ctx.fillStyle = '#0c0c0c'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) for (const s of ['L', 'R']) {
    const x = PAD + (s === 'L' ? 0 : HW), y = PAD + i * (CH + GAP), img = imgs[s][i];
    if (img) ctx.drawImage(img, x, y, HW, CH);
    else if (live && active === i && side === s && preview) {
      ctx.drawImage(preview, x, y, HW, CH);
    } else {
      ctx.fillStyle = s === side && active === i ? '#2a2a2a' : '#1b1b1b';
      ctx.fillRect(x, y, HW, CH);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(W / 2 - 0.5, PAD, 1, 4 * CH + 3 * GAP);

  const fy = PAD + 4 * CH + 3 * GAP;
  ctx.textAlign = 'center'; ctx.fillStyle = '#f3f1ec';
  ctx.font = '400 22px Anton, Impact, sans-serif';
  const a = (meta.cityL || 'city one').toUpperCase(), b = (meta.cityR || 'city two').toUpperCase();
  ctx.fillText(`${a}  ♥  ${b}`, W / 2, fy + 36);
  ctx.font = '500 10px Inter, sans-serif'; ctx.fillStyle = '#9a9a9a';
  const names = [meta.nameL, meta.nameR].filter(Boolean).join(' & ');
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  ctx.fillText([names, date].filter(Boolean).join('  ·  ').toUpperCase(), W / 2, fy + 56);
}

// Live camera preview: small, mirrored, black & white. Done by hand (not ctx.filter)
// so it looks the same in Safari / iPhone as in Chrome.
let pv = null, pctx = null;
export function makePreview(video) {
  if (!video || !video.videoWidth) return null;
  const w = 160, h = Math.round(160 * CH / HW);
  if (!pv) {
    pv = document.createElement('canvas'); pv.width = w; pv.height = h;
    pctx = pv.getContext('2d', { willReadFrequently: true });
  }
  const [sx, sy, cw, ch] = coverCrop(video.videoWidth, video.videoHeight, w, h);
  pctx.setTransform(-1, 0, 0, 1, w, 0);
  pctx.drawImage(video, sx, sy, cw, ch, 0, 0, w, h);
  pctx.setTransform(1, 0, 0, 1, 0, 0);
  const d = pctx.getImageData(0, 0, w, h), p = d.data;
  for (let k = 0; k < p.length; k += 4) {
    let v = 0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2];
    v = (v - 128) * 1.15 + 132;
    p[k] = p[k + 1] = p[k + 2] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  pctx.putImageData(d, 0, 0);
  return pv;
}

// Crop to a half-frame, make it black & white with grain, return a small JPEG data URL.
export function toHalf(source, sw, sh, mirror) {
  const c = document.createElement('canvas'); c.width = CAP_W; c.height = CAP_H;
  const x = c.getContext('2d');
  const [sx, sy, cw, ch] = coverCrop(sw, sh, CAP_W, CAP_H);
  if (mirror) { x.translate(CAP_W, 0); x.scale(-1, 1); }
  x.drawImage(source, sx, sy, cw, ch, 0, 0, CAP_W, CAP_H);
  const d = x.getImageData(0, 0, CAP_W, CAP_H), p = d.data;
  for (let k = 0; k < p.length; k += 4) {
    let v = 0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2];
    v = (v - 128) * 1.15 + 132 + (Math.random() - 0.5) * 14;
    p[k] = p[k + 1] = p[k + 2] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  x.putImageData(d, 0, 0);
  return c.toDataURL('image/jpeg', 0.62);
}

export function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

export function beep(actx, f, len = 0.09) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain();
  o.frequency.value = f; o.connect(g); g.connect(actx.destination);
  g.gain.setValueAtTime(0.18, actx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + len);
  o.start(); o.stop(actx.currentTime + len);
}
