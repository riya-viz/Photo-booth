const PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

export const clean = (s, max) => String(s ?? '').trim().slice(0, max);

export function cleanPhotos(arr) {
  if (!Array.isArray(arr) || arr.length !== 4) return null;
  for (const p of arr) {
    if (typeof p !== 'string' || p.length > 200000 || !PHOTO_RE.test(p)) return null;
  }
  return arr;
}

export const cleanVideoId = id => (/^[\w-]{11}$/.test(id || '') ? id : '');

export const cleanStart = n => Math.max(0, Math.min(36000, parseInt(n, 10) || 0));
