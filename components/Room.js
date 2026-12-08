'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Intro from './Intro';
import YouTubePlayer from './YouTubePlayer';
import Decorate from './Decorate';
import { api } from '@/lib/api';
import { setupCanvas, drawStrip, makePreview, toHalf, loadImg, beep, sleep, hitTest, defaultStyle, W, H } from '@/lib/strip';

const sideKey = code => `pb-side-${code}`;
const decorKey = code => `pb-decor-${code}`;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

export default function Room({ code }) {
  const router = useRouter();
  const cvRef = useRef(null), ctxRef = useRef(null), videoRef = useRef(null);
  const ytRef = useRef(null), flashRef = useRef(null), stripBoxRef = useRef(null);
  const S = useRef({
    side: 'R', imgs: { L: [], R: [] }, photos: { L: [], R: [] },
    meta: { nameL: '', cityL: '', nameR: '', cityR: '', song: '', line: '', videoId: '', start: 0 },
    live: false, active: -1, stopped: false, stream: null, raf: 0, actx: null,
    style: defaultStyle, decor: [], sel: null,
  }).current;

  const [intro, setIntro] = useState(true);
  const [view, setView] = useState('loading'); // loading | error | lobby | shoot | saving | retry | waiting | done
  const [side, setSide] = useState('R');
  const [meta, setMeta] = useState(S.meta);
  const [form, setForm] = useState({ name: '', city: '' });
  const [pose, setPose] = useState(1);
  const [count, setCount] = useState('');
  const [prog, setProg] = useState(0);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState('');
  const [tapHint, setTapHint] = useState(false);
  const [otherDone, setOtherDone] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  // decorate
  const [style, setStyle] = useState(defaultStyle);
  const [decor, setDecor] = useState([]);
  const [sel, setSel] = useState(null);
  const [decoColor, setDecoColor] = useState('#ffffff');
  const [decoSize, setDecoSize] = useState(34);
  const [canUndo, setCanUndo] = useState(false);
  const hist = useRef([]);
  const drag = useRef(null);

  // Show the intro once per browser tab.
  useLayoutEffect(() => {
    try { if (sessionStorage.getItem('pb-intro')) setIntro(false); } catch {}
  }, []);
  const introDone = () => { try { sessionStorage.setItem('pb-intro', '1'); } catch {} setIntro(false); };

  const other = side === 'L' ? 'R' : 'L';
  const myName = meta['name' + side];
  const otherName = meta['name' + other] || 'your partner';

  const redraw = () => {
    if (!ctxRef.current) return;
    drawStrip(ctxRef.current, {
      imgs: S.imgs, meta: S.meta, live: S.live, active: S.active, side: S.side,
      preview: S.live ? makePreview(videoRef.current) : null,
      style: S.style, decor: S.decor, selected: S.sel,
    });
  };

  async function applyRoom(b) {
    Object.assign(S.meta, {
      nameL: b.nameL || '', cityL: b.cityL || '', nameR: b.nameR || '', cityR: b.cityR || '',
      song: b.song || '', line: b.line || '', videoId: b.videoId || '', start: b.start || 0,
    });
    if (b.photosL) { S.photos.L = b.photosL; S.imgs.L = await Promise.all(b.photosL.map(loadImg)); }
    if (b.photosR) { S.photos.R = b.photosR; S.imgs.R = await Promise.all(b.photosR.map(loadImg)); }
    setMeta({ ...S.meta });
    redraw();
  }

  // Load the room and work out which half this person is.
  useEffect(() => {
    ctxRef.current = setupCanvas(cvRef.current);
    redraw();
    if (document.fonts) document.fonts.ready.then(redraw);
    setShareUrl(`${window.location.origin}/b/${code}`);
    let dead = false;
    (async () => {
      try {
        const b = await api(`/api/booths/${encodeURIComponent(code)}`);
        if (dead) return;
        await applyRoom(b);
        let mine = store.get(sideKey(code));
        if (mine !== 'L' && mine !== 'R') mine = !b.photosR ? 'R' : !b.photosL ? 'L' : 'R';
        S.side = mine; setSide(mine);
        if (!(b.photosL && b.photosR)) store.set(sideKey(code), mine);
        const theirs = mine === 'L' ? 'R' : 'L';
        setForm({ name: b['name' + mine] || '', city: b['city' + mine] || '' });
        setOtherDone(!!b['photos' + theirs]);
        if (b.photosL && b.photosR) { setProg(4); setView('done'); }
        else if (b['photos' + mine]) { setProg(4); setView('waiting'); }
        else setView('lobby');
      } catch (e) {
        if (!dead) { setErr(e.message); setView('error'); }
      }
    })();
    return () => {
      dead = true;
      S.live = false; cancelAnimationFrame(S.raf);
      if (S.stream) S.stream.getTracks().forEach(t => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // While in the lobby or waiting, check every few seconds if the partner has posed.
  useEffect(() => {
    if (view !== 'lobby' && view !== 'waiting') return;
    let busy = false;
    const t = setInterval(async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const s = await api(`/api/booths/${encodeURIComponent(code)}?status=1`);
        const theirs = S.side === 'L' ? s.hasR : s.hasL;
        if (theirs && !S.imgs[S.side === 'L' ? 'R' : 'L'].length) {
          const b = await api(`/api/booths/${encodeURIComponent(code)}`);
          await applyRoom(b);
          setOtherDone(true);
          if (b.photosL && b.photosR) setView('done');
        }
      } catch {}
      busy = false;
    }, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, code]);

  // Decorations: restore this device's saved design once the strip is complete...
  useEffect(() => {
    if (view !== 'done') return;
    try {
      const v = JSON.parse(store.get(decorKey(code)) || 'null');
      if (v) { setStyle({ ...defaultStyle, ...v.style }); setDecor(Array.isArray(v.decor) ? v.decor : []); }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, code]);

  // ...and keep the canvas + saved copy in sync with every change.
  useEffect(() => {
    S.style = style; S.decor = decor; S.sel = sel;
    redraw();
    if (view === 'done') store.set(decorKey(code), JSON.stringify({ style, decor }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, decor, sel, view, code]);

  const pushHist = () => {
    hist.current.push(JSON.stringify(decor));
    if (hist.current.length > 50) hist.current.shift();
    setCanUndo(true);
  };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function addSticker(s) {
    pushHist();
    const it = {
      id: newId(), type: 'sticker', value: s + '\uFE0E', color: decoColor, size: decoSize,
      x: W / 2 + (Math.random() - 0.5) * 220, y: 60 + Math.random() * (H - 200),
    };
    setDecor(d => [...d, it]); setSel(it.id);
  }
  function addText(t) {
    pushHist();
    const it = { id: newId(), type: 'text', value: t, font: style.font, color: decoColor, size: Math.max(decoSize, 28), x: W / 2, y: H / 2 };
    setDecor(d => [...d, it]); setSel(it.id);
  }
  function removeSel() {
    if (!sel) return;
    pushHist(); setDecor(d => d.filter(it => it.id !== sel)); setSel(null);
  }
  function clearDecor() {
    if (!decor.length) return;
    pushHist(); setDecor([]); setSel(null);
  }
  function undo() {
    const prev = hist.current.pop();
    if (prev !== undefined) { setDecor(JSON.parse(prev)); setSel(null); }
    setCanUndo(hist.current.length > 0);
  }
  function changeColor(c) {
    setDecoColor(c);
    if (sel) { pushHist(); setDecor(d => d.map(it => (it.id === sel ? { ...it, color: c } : it))); }
  }
  function changeSize(n) {
    setDecoSize(n);
    if (sel) setDecor(d => d.map(it => (it.id === sel ? { ...it, size: n } : it)));
  }

  // Drag stickers on the strip (mouse + touch).
  function toStrip(e) {
    const r = cvRef.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  function onPointerDown(e) {
    if (view !== 'done') return;
    const p = toStrip(e);
    const id = hitTest(ctxRef.current, S.decor, p.x, p.y);
    setSel(id);
    if (!id) return;
    const it = S.decor.find(d => d.id === id);
    pushHist();
    drag.current = { id, dx: p.x - it.x, dy: p.y - it.y };
    try { cvRef.current.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  }
  function onPointerMove(e) {
    const g = drag.current;
    if (!g) return;
    const p = toStrip(e);
    const x = Math.max(0, Math.min(W, p.x - g.dx)), y = Math.max(0, Math.min(H, p.y - g.dy));
    setDecor(d => d.map(it => (it.id === g.id ? { ...it, x, y } : it)));
  }
  const onPointerUp = () => { drag.current = null; };

  // Arrow keys nudge, Delete removes the selected sticker.
  useEffect(() => {
    if (view !== 'done') return;
    const onKey = e => {
      if (!S.sel || /INPUT|TEXTAREA|SELECT/.test((document.activeElement && document.activeElement.tagName) || '')) return;
      const step = e.shiftKey ? 10 : 2;
      let dx = 0, dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); return; }
      else return;
      e.preventDefault();
      setDecor(d => d.map(it => (it.id === S.sel ? { ...it, x: it.x + dx, y: it.y + dy } : it)));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, decor, sel]);

  function onField(k, v) {
    const f = { ...form, [k]: v };
    setForm(f);
    S.meta['name' + S.side] = f.name.trim();
    S.meta['city' + S.side] = f.city.trim();
    setMeta({ ...S.meta }); redraw();
  }

  function checkForm() {
    if (!form.name.trim() || !form.city.trim()) { setErr('Add your name and city first.'); return false; }
    return true;
  }

  function flash() {
    const el = flashRef.current;
    el.style.transition = 'none'; el.style.opacity = '1';
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = ''; el.style.opacity = '0'; }));
  }

  async function startCamera() {
    setErr('');
    if (!checkForm()) return;
    // Song + sound must start inside the tap, before any await (iPhone rule).
    if (ytRef.current) ytRef.current.play();
    try {
      S.actx = S.actx || new (window.AudioContext || window.webkitAudioContext)();
      if (S.actx.state === 'suspended') S.actx.resume();
    } catch {}

    try {
      S.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false,
      });
    } catch {
      if (ytRef.current) ytRef.current.fadeOut();
      setErr('Camera blocked. Allow camera access for this site in your browser settings, or use 4 photos instead.');
      return;
    }
    const v = videoRef.current;
    v.srcObject = S.stream;
    await v.play();

    S.stopped = false; S.live = true; S.imgs[S.side] = []; S.photos[S.side] = [];
    setProg(0); setView('shoot');
    if (window.innerWidth < 900) stripBoxRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => { if (S.meta.videoId && ytRef.current && !ytRef.current.isPlaying()) setTapHint(true); }, 1500);

    const loop = () => { redraw(); if (S.live) S.raf = requestAnimationFrame(loop); };
    loop();

    for (let i = 0; i < 4 && !S.stopped; i++) {
      S.active = i; setPose(i + 1);
      for (let n = 3; n > 0 && !S.stopped; n--) { setCount(String(n)); beep(S.actx, 660); await sleep(1000); }
      if (S.stopped) break;
      setCount(''); flash(); beep(S.actx, 1320, 0.2);
      const d = toHalf(v, v.videoWidth, v.videoHeight, true);
      S.photos[S.side][i] = d;
      S.imgs[S.side][i] = await loadImg(d);
      setProg(i + 1);
      await sleep(800);
    }
    stopCamera();
    if (S.stopped) { S.imgs[S.side] = []; S.photos[S.side] = []; setProg(0); redraw(); setView('lobby'); return; }
    await save();
  }

  function stopCamera() {
    S.live = false; S.active = -1; cancelAnimationFrame(S.raf); setCount(''); setTapHint(false);
    if (S.stream) S.stream.getTracks().forEach(t => t.stop());
    S.stream = null;
    if (ytRef.current) ytRef.current.fadeOut();
    redraw();
  }

  async function usePhotos(files) {
    setErr('');
    if (!checkForm()) return;
    const list = [...files].filter(f => f.type.startsWith('image/')).slice(0, 4);
    if (list.length < 4) { setErr(`Pick 4 photos (you picked ${list.length}).`); return; }
    S.imgs[S.side] = []; S.photos[S.side] = [];
    for (let i = 0; i < 4; i++) {
      const url = URL.createObjectURL(list[i]);
      const im = await loadImg(url);
      const d = toHalf(im, im.naturalWidth, im.naturalHeight, false);
      URL.revokeObjectURL(url);
      S.photos[S.side][i] = d; S.imgs[S.side][i] = await loadImg(d);
      setProg(i + 1); redraw();
    }
    await save();
  }

  async function save() {
    setView('saving'); setErr('');
    try {
      const b = await api(`/api/booths/${encodeURIComponent(code)}`, {
        method: 'PATCH',
        body: JSON.stringify({ side: S.side, name: S.meta['name' + S.side], city: S.meta['city' + S.side], photos: S.photos[S.side] }),
      });
      await applyRoom(b);
      store.set(sideKey(code), S.side);
      if (b.photosL && b.photosR) setView('done');
      else setView('waiting');
    } catch (e) {
      setErr(e.message); setView('retry');
    }
  }

  async function copyText(text, which) {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t);
      t.select(); try { document.execCommand('copy'); } catch {} t.remove();
    }
    setCopied(which); setTimeout(() => setCopied(''), 1500);
  }

  async function shareRoom() {
    const text = `Let's do the long distance photobooth 📸\nRoom code: ${code}`;
    if (navigator.share) {
      try { await navigator.share({ title: '2 Cities Photobooth', text, url: shareUrl }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    copyText(`${text}\n${shareUrl}`, 'link');
  }

  const waText = encodeURIComponent(`Let's do the long distance photobooth 📸\nRoom code: ${code}\n${shareUrl}`);

  // iPhone/Android: share sheet with the image ("Save Image" → Photos). Laptop: normal download.
  function saveStrip() {
    const keep = S.sel;
    S.sel = null; redraw(); // no dashed selection box in the saved image
    cvRef.current.toBlob(async blob => {
      S.sel = keep; redraw();
      const name = `${S.meta.cityL || 'city'}-${S.meta.cityR || 'city'}-photobooth.png`.toLowerCase().replace(/\s+/g, '-');
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.maxTouchPoints > 0 && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: '2 Cities Photobooth' }); return; }
        catch (e) { if (e.name === 'AbortError') return; }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }

  const codeCard = (
    <div className="codecard">
      <button className="code" onClick={() => copyText(code, 'code')} aria-label="Copy room code">
        <small>room code</small>
        <span>{code}</span>
        <small>{copied === 'code' ? 'Copied ✓' : 'Tap to copy'}</small>
      </button>
      <div className="btns">
        <button onClick={shareRoom}>{copied === 'link' ? 'Copied ✓' : 'Share'}</button>
        <a className="btn ghost" href={`https://wa.me/?text=${waText}`} target="_blank" rel="noreferrer">WhatsApp</a>
      </div>
    </div>
  );

  return (
    <>
      {intro && <Intro onDone={introDone} />}
      <main className="wrap">
        <section className="side">
          {view === 'loading' && <p className="tag">Opening room {code}…</p>}

          {view === 'error' && (
            <>
              <div className="tag">room {code}</div>
              <div className="star">★</div>
              <h1>Can't open<br />this room</h1>
              <p className="err">{err}</p>
              <div className="btns"><button onClick={() => router.push('/')}>Go home</button></div>
            </>
          )}

          {view === 'lobby' && (
            <>
              <div className="tag">{side === 'L' ? 'your room is ready' : `${meta.nameL || 'Your partner'} invited you`}</div>
              <div className="star">★</div>
              <h1>{side === 'L' ? <>Send the<br />code</> : <>Your half<br />is waiting</>}</h1>
              <p className="small">
                {side === 'L'
                  ? 'Share the room code with your person. You both take 4 poses, in any order, from your own cities.'
                  : 'Take 4 poses to fill your side of the strip. The song starts when you do.'}
              </p>
              {side === 'L' && codeCard}
              <p className="status">
                <span className={`dot${otherDone ? ' on' : ''}`} />
                {otherDone ? `${otherName} has posed ✓` : `Waiting for ${otherName} to pose`}
              </p>
              {myName && meta['city' + side] && side === 'L' ? (
                <p className="small">Posing as <b>{myName}</b> from <b>{meta['city' + side]}</b></p>
              ) : (
                <div className="fields">
                  <label>Your name<input type="text" value={form.name} maxLength={24} autoComplete="given-name" placeholder="Riya" onChange={e => onField('name', e.target.value)} /></label>
                  <label>Your city<input type="text" value={form.city} maxLength={24} placeholder="Tokyo" onChange={e => onField('city', e.target.value)} /></label>
                </div>
              )}
              <div className="btns">
                <button onClick={startCamera}>Start my half</button>
                <label className="file-btn">Use 4 photos
                  <input type="file" accept="image/*" multiple onChange={e => { usePhotos(e.target.files); e.target.value = ''; }} />
                </label>
              </div>
              {err && <p className="err">{err}</p>}
            </>
          )}

          {view === 'shoot' && (
            <>
              <div className="tag">look at the camera</div>
              <div className="star">★</div>
              <h1>Pose {pose}<br />of 4</h1>
              <p className="small">A countdown runs before each shot. Change your pose between flashes.</p>
              <div className="btns"><button className="ghost" onClick={() => { S.stopped = true; }}>Stop</button></div>
            </>
          )}

          {view === 'saving' && (
            <>
              <div className="tag">almost there</div>
              <div className="star spin">★</div>
              <h1>Saving<br />your half…</h1>
            </>
          )}

          {view === 'retry' && (
            <>
              <div className="tag">not saved yet</div>
              <div className="star">★</div>
              <h1>Try<br />again</h1>
              <p className="err">{err}</p>
              <div className="btns"><button onClick={save}>Save again</button></div>
            </>
          )}

          {view === 'waiting' && (
            <>
              <div className="tag">your half is saved</div>
              <div className="star spin">★</div>
              <h1>Waiting for<br />{otherName}</h1>
              <p className="small">This page updates by itself when they finish. Haven't sent the code yet?</p>
              {codeCard}
            </>
          )}

          {view === 'done' && (
            <>
              <div className="tag">strip complete · room {code}</div>
              <div className="star">★</div>
              <h1>2 cities<br />1 strip</h1>
              <p className="small">Decorate it with colours, stickers and a caption, then save it.</p>
              <div className="btns">
                <button onClick={saveStrip}>Save strip</button>
                <button className="ghost" onClick={shareRoom}>{copied === 'link' ? 'Copied ✓' : 'Share'}</button>
              </div>
              <div className="btns"><button className="ghost" onClick={() => router.push('/')}>Make another</button></div>
            </>
          )}
        </section>

        <div className="stripbox" ref={stripBoxRef}>
          <canvas ref={cvRef} id="strip" aria-label="Photo strip" className={view === 'done' ? 'decorating' : ''}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} />
          <div className="count">{count}</div>
        </div>

        <section className="song">
          {view === 'done' ? (
            <Decorate
              style={style} onStyle={patch => setStyle(st => ({ ...st, ...patch }))}
              color={decoColor} onColor={changeColor} size={decoSize} onSize={changeSize}
              onSticker={addSticker} onText={addText} selected={sel}
              onRemove={removeSel} onUndo={undo} onClear={clearDecor} canUndo={canUndo}
            />
          ) : (
            <>
            <div className="tag">now playing</div>
            <h2>{meta.line || meta.song || 'One song, two cities'}</h2>
            <div className="bar"><i style={{ width: `${(prog / 4) * 100}%` }} /></div>
            {meta.song && <p className="small songname">♪ {meta.song}</p>}
            {meta.videoId && (
              <div className="ytbox">
                <YouTubePlayer ref={ytRef} videoId={meta.videoId} start={meta.start} />
              </div>
            )}
            {tapHint && <p className="hint">Song not playing? Tap ▶ on the video once.</p>}
            </>
          )}
        </section>

        <div className="flash" ref={flashRef} />
        <video ref={videoRef} playsInline muted autoPlay className="cam" />
      </main>
    </>
  );
}