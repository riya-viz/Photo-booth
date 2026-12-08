// Canvas drawing, filters, decorations and photo capture for the strip (browser only).
export const SCALE = 2, W = 460, PAD = 22, HW = (W - PAD * 2) / 2;
export const CH = Math.round(HW * 1.15), GAP = 14, FOOT = 74;
export const H = PAD + 4 * CH + 3 * GAP + FOOT;
const CAP_W = 240, CAP_H = Math.round(240 * CH / HW);

// ---------- decorate options ----------
export const FRAMES = [
  { id: 'black', name: 'Black', bg: '#0c0c0c', ink: '#f3f1ec', sub: '#9a9a9a', empty: '#1b1b1b' },
  { id: 'ivory', name: 'Ivory', bg: '#f4efe6', ink: '#1a1a1a', sub: '#6b6b6b', empty: '#ddd6ca' },
  { id: 'red', name: 'Red', bg: '#b3203a', ink: '#fff3f0', sub: '#f6c9cf', empty: '#8e1a2e' },
  { id: 'pink', name: 'Pink', bg: '#f2b8c6', ink: '#5a1a2b', sub: '#8a4155', empty: '#e49fb1' },
  { id: 'blue', name: 'Blue', bg: '#1f3a8a', ink: '#eef2ff', sub: '#b8c4f0', empty: '#18306f' },
  { id: 'sage', name: 'Sage', bg: '#7d9a7a', ink: '#f4f7f2', sub: '#e3ebe0', empty: '#6a8567' },
];
export const FILTERS = [
  { id: 'bw', name: 'B&W' },
  { id: 'original', name: 'Original' },
  { id: 'sepia', name: 'Sepia' },
  { id: 'blue', name: 'Blue' },
  { id: 'red', name: 'Red' },
];
export const FONTS = [
  { id: 'serif', name: 'Italic serif', css: 'italic 400 {s}px "Playfair Display", Georgia, serif' },
  { id: 'bold', name: 'Bold', css: '400 {s}px Anton, Impact, sans-serif' },
  { id: 'hand', name: 'Handwritten', css: '600 {s}px Caveat, "Comic Sans MS", cursive' },
];
export const DECO_COLORS = ['#ffffff', '#111111', '#e11d48', '#f9a8d4', '#f5c542', '#60a5fa'];
export const STICKERS = ['♥', '♡', '★', '✦', '✧', '✿', '❀', '☾', '☀', '☁', '♪', '✌'];
export const defaultStyle = { frame: 'black', filter: 'bw', caption: '', font: 'serif' };

const SYMBOL_FONT = '"Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols 2", sans-serif';
const fontCss = (id, size) => (FONTS.find(f => f.id === id) || FONTS[0]).css.replace('{s}', Math.round(size));
export const itemFont = it => (it.type === 'text' ? fontCss(it.font, it.size) : `400 ${Math.round(it.size)}px ${SYMBOL_FONT}`);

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
const clamp = v => (v < 0 ? 0 : v > 255 ? 255 : v);

// Photo looks are applied when drawing (photos are stored in colour), cached per image.
const filterCache = new WeakMap();
function filtered(img, filter) {
  if (filter === 'original') return img;
  let m = filterCache.get(img);
  if (!m) { m = {}; filterCache.set(img, m); }
  if (m[filter]) return m[filter];
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let k = 0; k < p.length; k += 4) {
    let v = 0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2];
    v = (v - 128) * 1.15 + 132 + (Math.random() - 0.5) * 12; // contrast + film grain
    let r = v, g = v, b = v;
    if (filter === 'sepia') { r = v * 1.08 + 18; g = v * 0.95 + 6; b = v * 0.78; }
    else if (filter === 'blue') { r = v * 0.72; g = v * 0.88 + 8; b = v * 1.05 + 34; }
    else if (filter === 'red') { r = v * 1.05 + 40; g = v * 0.7; b = v * 0.75; }
    p[k] = clamp(r); p[k + 1] = clamp(g); p[k + 2] = clamp(b);
  }
  x.putImageData(d, 0, 0);
  m[filter] = c;
  return c;
}

export function itemBox(ctx, it) {
  ctx.font = itemFont(it);
  const w = ctx.measureText(it.value).width, h = it.size;
  return { x: it.x - w / 2 - 6, y: it.y - h / 2 - 6, w: w + 12, h: h + 12 };
}

// Which decoration is under this point (topmost first)?
export function hitTest(ctx, decor, x, y) {
  for (let i = decor.length - 1; i >= 0; i--) {
    const b = itemBox(ctx, decor[i]);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return decor[i].id;
  }
  return null;
}

export function drawStrip(ctx, { imgs, meta, live, active, side, preview, style = defaultStyle, decor = [], selected = null }) {
  const fr = FRAMES.find(f => f.id === style.frame) || FRAMES[0];
  ctx.fillStyle = fr.bg; ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 4; i++) for (const s of ['L', 'R']) {
    const x = PAD + (s === 'L' ? 0 : HW), y = PAD + i * (CH + GAP), img = imgs[s][i];
    if (img) ctx.drawImage(filtered(img, style.filter), x, y, HW, CH);
    else if (live && active === i && side === s && preview) ctx.drawImage(preview, x, y, HW, CH);
    else {
      ctx.fillStyle = fr.empty; ctx.fillRect(x, y, HW, CH);
      if (s === side && active === i) { ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(x, y, HW, CH); }
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(W / 2 - 0.5, PAD, 1, 4 * CH + 3 * GAP);

  // footer
  const fy = PAD + 4 * CH + 3 * GAP;
  const cities = `${(meta.cityL || 'city one').toUpperCase()}  ♥  ${(meta.cityR || 'city two').toUpperCase()}`;
  const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
  const names = [meta.nameL, meta.nameR].filter(Boolean).join(' & ').toUpperCase();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = fr.ink;
  if (style.caption) {
    ctx.font = fontCss(style.font, 26);
    ctx.fillText(style.caption, W / 2, fy + 38);
    ctx.font = '500 10px Inter, sans-serif'; ctx.fillStyle = fr.sub;
    ctx.fillText(`${cities}  ·  ${date}`, W / 2, fy + 58);
  } else {
    ctx.font = '400 22px Anton, Impact, sans-serif';
    ctx.fillText(cities, W / 2, fy + 36);
    ctx.font = '500 10px Inter, sans-serif'; ctx.fillStyle = fr.sub;
    ctx.fillText([names, date].filter(Boolean).join('  ·  '), W / 2, fy + 56);
  }

  // stickers + text
  ctx.textBaseline = 'middle';
  for (const it of decor) {
    ctx.font = itemFont(it); ctx.fillStyle = it.color;
    ctx.fillText(it.value, it.x, it.y);
  }
  ctx.textBaseline = 'alphabetic';

  // selection box
  const sel = selected && decor.find(d => d.id === selected);
  if (sel) {
    const b = itemBox(ctx, sel);
    ctx.save(); ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeRect(b.x + 1, b.y + 1, b.w, b.h);
    ctx.strokeStyle = '#fff'; ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.restore();
  }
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
    const v = clamp((0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2] - 128) * 1.15 + 132);
    p[k] = p[k + 1] = p[k + 2] = v;
  }
  pctx.putImageData(d, 0, 0);
  return pv;
}

// Crop a photo to a half-frame and return a small colour JPEG (looks are applied later).
export function toHalf(source, sw, sh, mirror) {
  const c = document.createElement('canvas'); c.width = CAP_W; c.height = CAP_H;
  const x = c.getContext('2d');
  const [sx, sy, cw, ch] = coverCrop(sw, sh, CAP_W, CAP_H);
  if (mirror) { x.translate(CAP_W, 0); x.scale(-1, 1); }
  x.drawImage(source, sx, sy, cw, ch, 0, 0, CAP_W, CAP_H);
  return c.toDataURL('image/jpeg', 0.7);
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