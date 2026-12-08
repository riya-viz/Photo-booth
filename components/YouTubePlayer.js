'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

// Loads the official YouTube IFrame API once.
let apiPromise;
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise(resolve => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(window.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

const YouTubePlayer = forwardRef(function YouTubePlayer({ videoId, start = 0, onTitle }, ref) {
  const host = useRef(null);
  const player = useRef(null);
  const ready = useRef(false);
  const fadeTimer = useRef(null);

  useEffect(() => {
    if (!videoId) return;
    let dead = false;
    loadYT().then(YT => {
      if (dead || !host.current) return;
      const el = document.createElement('div');
      host.current.innerHTML = '';
      host.current.appendChild(el);
      player.current = new YT.Player(el, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: { start, playsinline: 1, rel: 0 },
        events: {
          onReady: e => {
            ready.current = true;
            const title = e.target.getVideoData && e.target.getVideoData().title;
            if (title && onTitle) onTitle(title);
          },
        },
      });
    });
    return () => {
      dead = true;
      ready.current = false;
      clearInterval(fadeTimer.current);
      try { player.current && player.current.destroy(); } catch {}
      player.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, start]);

  useImperativeHandle(ref, () => ({
    // Call from a click so the browser allows sound.
    play() {
      const p = player.current;
      if (!p || !ready.current) return;
      clearInterval(fadeTimer.current);
      p.setVolume(100);
      p.seekTo(start, true);
      p.playVideo();
    },
    // iPhone sometimes blocks play() from code; the page shows a "tap play" hint then.
    isPlaying() {
      try { return !!player.current && player.current.getPlayerState() === 1; } catch { return false; }
    },
    fadeOut() {
      const p = player.current;
      if (!p || !ready.current) return;
      let v = 100;
      clearInterval(fadeTimer.current);
      fadeTimer.current = setInterval(() => {
        v -= 8;
        if (v <= 0) { clearInterval(fadeTimer.current); p.pauseVideo(); p.setVolume(100); }
        else p.setVolume(v);
      }, 120);
    },
  }), [start]);

  return <div className="yt" ref={host} />;
});

export default YouTubePlayer;
