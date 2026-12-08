// fetch wrapper: never crashes on an empty/HTML response, always gives a readable error.
export async function api(url, opts = {}) {
  let r;
  try {
    r = await fetch(url, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      cache: 'no-store',
    });
  } catch {
    throw new Error('No internet connection. Check your network and try again.');
  }
  let data = {};
  try { data = await r.json(); } catch {}
  if (!r.ok) throw new Error(data.error || `Server error (${r.status}). Check the terminal running "npm run dev".`);
  return data;
}