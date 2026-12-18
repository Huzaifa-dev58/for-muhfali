/* main.js — boots the whole experience */
import { loadManifest } from './media.js';
import { initIntro } from './sections/intro.js';
import { initGallery } from './sections/gallery.js';
import { initVoice } from './sections/voice.js';
import { initLetter } from './sections/letter.js';
import { initNovel } from './sections/novel.js';
import { initFinale } from './sections/finale.js';

const manifest = await loadManifest();

initIntro();
initGallery(manifest);
initVoice(manifest);
initLetter(manifest);
initNovel(manifest);
initFinale(manifest);

/* ── chapter rail: active dot + light/dark awareness ─────── */
const rail = document.getElementById('rail');
const railLinks = [...rail.querySelectorAll('a')];
const sections = ['s1', 's2', 's3', 's4', 's5', 's6']
  .map((id) => document.getElementById(id))
  .filter(Boolean);

const lightScenes = new Set(['s2', 's3', 's4']);

const railObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const id = entry.target.dataset.scene || entry.target.id;
      railLinks.forEach((a) => a.classList.toggle('active', a.dataset.scene === id));
      rail.classList.toggle('on-light', lightScenes.has(id));
    }
  },
  { threshold: 0.45 }
);
sections.forEach((s) => railObserver.observe(s));

/* ── pause heavy sections that are off-screen ────────────── */
const perfObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      document.documentElement.classList.toggle(
        `vis-${entry.target.id}`,
        entry.isIntersecting
      );
    }
  },
  { threshold: 0.05 }
);
sections.forEach((s) => perfObserver.observe(s));
