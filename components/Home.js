'use client';
import { useLayoutEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Intro from './Intro';
import { api } from '@/lib/api';
import { parseYouTube } from '@/lib/youtube';

export default function Home() {
  const router = useRouter();
  const [intro, setIntro] = useState(true);
  const [mode, setMode] = useState('start'); // start | create | join
  const [form, setForm] = useState({ name: '', city: '', yt: '', line: '' });
  const [joinCode, setJoinCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useLayoutEffect(() => {
    try { if (sessionStorage.getItem('pb-intro')) setIntro(false); } catch {}
  }, []);
  const introDone = () => { try { sessionStorage.setItem('pb-intro', '1'); } catch {} setIntro(false); };

  const yt = parseYouTube(form.yt);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function createRoom(e) {
    e.preventDefault();
    setErr('');
    if (!form.name.trim() || !form.city.trim()) return setErr('Add your name and city.');
    if (form.yt.trim() && !yt) return setErr('That YouTube link does not look right.');
    setBusy(true);
    try {
      const { code } = await api('/api/booths', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name, city: form.city, line: form.line,
          videoId: yt ? yt.id : '', start: yt ? yt.start : 0,
        }),
      });
      try { localStorage.setItem(`pb-side-${code}`, 'L'); } catch {}
      router.push(`/b/${code}`);
    } catch (e2) {
      setErr(e2.message); setBusy(false);
    }
  }

  function join(e) {
    e.preventDefault();
    const c = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length !== 6) return setErr('Room codes have 6 letters/numbers.');
    router.push(`/b/${c}`);
  }

  return (
    <>
      {intro && <Intro onDone={introDone} />}
      <main className="wrap home">
        <section className="side">
          <div className="tag">long distance photobooth</div>
          <div className="star">★</div>
          <h1>4 poses<br />1 song<br />2 cities</h1>
          <p className="small">Create a room, send the code to your person, and each of you takes 4 poses from your own city. Your halves meet on one strip.</p>
        </section>

        <div className="demo" aria-hidden="true">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="demo-frame" style={{ "--d": `${i * 0.6}s` }}><i /><i /></div>
          ))}
          <div className="demo-foot">YOUR CITY ♥ THEIR CITY</div>
        </div>

        <section className="panel">
          {mode === 'start' && (
            <div className="choices">
              <button className="big" onClick={() => { setErr(''); setMode('create'); }}>
                <span>Create a room</span><small>Get a code to send your partner</small>
              </button>
              <button className="big ghost" onClick={() => { setErr(''); setMode('join'); }}>
                <span>Join with code</span><small>Your partner sent you one</small>
              </button>
            </div>
          )}

          {mode === 'create' && (
            <form className="fields" onSubmit={createRoom}>
              <h2 className="panel-title">New room</h2>
              <label>Your name<input type="text" value={form.name} maxLength={24} autoComplete="given-name" placeholder="Ashish" onChange={e => set('name', e.target.value)} /></label>
              <label>Your city<input type="text" value={form.city} maxLength={24} placeholder="Gorakhpur" onChange={e => set('city', e.target.value)} /></label>
              <label>YouTube song link (optional)
                <input type="url" inputMode="url" value={form.yt} placeholder="https://youtu.be/…" onChange={e => set('yt', e.target.value)} />
              </label>
              {form.yt.trim() && (yt ? <span className="ok">✓ Song found{yt.start ? ` · starts at ${yt.start}s` : ''}</span> : <span className="err">Paste a youtube.com or youtu.be link.</span>)}
              <label>A line for the strip (optional)<input type="text" value={form.line} maxLength={60} placeholder="see you on the other half" onChange={e => set('line', e.target.value)} /></label>
              <div className="btns">
                <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create room'}</button>
                <button type="button" className="ghost" onClick={() => { setErr(''); setMode('start'); }}>Back</button>
              </div>
              {err && <p className="err">{err}</p>}
            </form>
          )}

          {mode === 'join' && (
            <form className="fields" onSubmit={join}>
              <h2 className="panel-title">Join a room</h2>
              <label>Room code
                <input type="text" className="codeinput" value={joinCode} maxLength={7} placeholder="K7P4XM"
                  autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false}
                  onChange={e => setJoinCode(e.target.value.toUpperCase())} />
              </label>
              <div className="btns">
                <button type="submit">Join</button>
                <button type="button" className="ghost" onClick={() => { setErr(''); setMode('start'); }}>Back</button>
              </div>
              {err && <p className="err">{err}</p>}
            </form>
          )}
        </section>
      </main>
    </>
  );
}