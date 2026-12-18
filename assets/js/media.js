/* media.js — loads manifest.json + text files, gracefully falls back to empty states */

export async function loadManifest() {
  try {
    const res = await fetch('media/manifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('no manifest');
    return await res.json();
  } catch {
    return {
      photos: [], voices: [], satellites: [], songs: [],
      letter: null, novel: null, finalMessage: null,
    };
  }
}

export async function loadText(path) {
  if (!path) return null;
  try {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) return null;
    const txt = await res.text();
    return txt.trim() ? txt : null;
  } catch {
    return null;
  }
}

/** Simple audio bus: only one thing plays at a time, site-wide. */
export function createAudioBus() {
  let current = null;
  const listeners = new Set();
  function stopAll(except) {
    if (current && current !== except) current.stop();
  }
  return {
    register(player) {
      listeners.add(player);
      player.onPlay(() => {
        stopAll(player);
        current = player;
      });
    },
  };
}

/** rAF-throttled scroll listener */
export function onScrollRAF(fn) {
  let ticking = false;
  function handler() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      fn();
      ticking = false;
    });
  }
  addEventListener('scroll', handler, { passive: true });
  addEventListener('resize', handler, { passive: true });
  handler();
}

export const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
