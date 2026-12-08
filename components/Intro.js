'use client';
import { useEffect, useState } from 'react';

// Minimal welcome animation: letters rise, a mini strip drops and each frame flashes,
// then the curtain lifts. Tap anywhere to skip.
const WORD = 'PHOTOBOOTH';

export default function Intro({ onDone }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t1 = setTimeout(() => setLeaving(true), reduce ? 300 : 2700);
    const t2 = setTimeout(onDone, reduce ? 400 : 3400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);

  const skip = () => { setLeaving(true); setTimeout(onDone, 500); };

  return (
    <div className={`intro${leaving ? ' out' : ''}`} onClick={skip} role="button" aria-label="Skip intro" tabIndex={0}
      onKeyDown={e => (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') && skip()}>
      <div className="intro-inner">
        <div className="intro-star">★</div>
        <div className="intro-small">welcome to</div>
        <h1 className="intro-word" aria-label="Photobooth">
          {WORD.split('').map((ch, i) => (
            <span key={i} style={{ animationDelay: `${0.25 + i * 0.05}s` }}>{ch}</span>
          ))}
        </h1>
        <div className="intro-strip" aria-hidden="true">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="intro-frame" style={{ animationDelay: `${1.1 + i * 0.28}s` }}>
              <i /><i />
            </div>
          ))}
        </div>
        <div className="intro-tag">4 poses · 1 song · 2 cities</div>
      </div>
    </div>
  );
}