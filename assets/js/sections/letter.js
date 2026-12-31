/* letter.js — Section IV
   Vintage paper that drinks in the letter text (media/letter/*.txt),
   and two cassette players — one favourite song per side. */

import { loadText, createAudioBus } from '../media.js';

const bus = createAudioBus();

export async function initLetter(manifest) {
  /* ── the paper ── */
  const body = document.getElementById('letterBody');
  const letter = await loadText(manifest.letter);

  if (letter) {
    body.classList.remove('is-empty');
    body.innerHTML = letter
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
      .join('');

    /* the paper scrolls — a soft bottom fade whispers "keep reading"
       whenever more of the letter waits below the fold */
    const paper = document.getElementById('letterPaper');
    const syncPaper = () => {
      const more = body.scrollHeight - body.clientHeight > 6;
      const atEnd = body.scrollTop >= body.scrollHeight - body.clientHeight - 12;
      paper.classList.toggle('can-scroll', more && !atEnd);
    };
    body.addEventListener('scroll', syncPaper, { passive: true });
    addEventListener('resize', syncPaper);
    requestAnimationFrame(syncPaper);
  } else {
    body.classList.add('is-empty');
    body.innerHTML = `
      <div class="paper-empty">
        <b>a letter is being written</b>
        the words meant for this page are still on their way
        <div class="paper-rulezone" aria-hidden="true"></div>
      </div>`;
  }

  /* ── cassettes ── */
  const songs = manifest.songs || [];
  buildCassette('cassetteA', songs[0], 'SIDE A');
  buildCassette('cassetteB', songs[1], 'SIDE B');
}

function buildCassette(slotId, song, sideLabel) {
  const slot = document.getElementById(slotId);
  const hasSong = !!song;
  const el = document.createElement('div');
  el.className = 'cassette' + (hasSong ? '' : ' is-awaiting');
  el.innerHTML = `
    <div class="cas-body">
      <div class="cas-label">
        <span class="cas-side">${sideLabel}</span>
        <span class="cas-title">${hasSong ? escapeHtml(song.title || 'untitled song') : 'awaiting its song'}</span>
      </div>
      <div class="cas-window">
        <div class="reel reel--l"><i></i></div>
        <div class="cas-tape"></div>
        <div class="reel reel--r"><i></i></div>
      </div>
    </div>
    <div class="cas-controls">
      <button class="cas-play" aria-label="Play ${sideLabel}">
        <svg class="ico-play" viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>
        <svg class="ico-pause" viewBox="0 0 24 24"><path d="M7 5h3.4v14H7zM13.6 5H17v14h-3.6z"/></svg>
      </button>
      <div class="cas-progress"><i></i></div>
      <span class="cas-time">0:00</span>
    </div>`;
  slot.appendChild(el);

  if (!hasSong) {
    el.querySelector('.cas-play').addEventListener('click', () => nudge(el));
    return;
  }

  const audio = new Audio(song.src);
  audio.preload = 'metadata';
  const playBtn = el.querySelector('.cas-play');
  const bar = el.querySelector('.cas-progress i');
  const tape = el.querySelector('.cas-tape');
  const time = el.querySelector('.cas-time');
  const fmt = (s) => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';

  bus.register({ stop: () => audio.pause(), onPlay: (cb) => audio.addEventListener('play', cb) });

  function paint() {
    const dur = audio.duration || 0;
    const p = dur ? audio.currentTime / dur : 0;
    bar.style.width = `${(p * 100).toFixed(1)}%`;
    tape.style.setProperty('--tape-l', `${(8 + p * 84).toFixed(1)}%`);
    el.style.setProperty('--spool-l', (1 - 0.38 * p).toFixed(3));
    el.style.setProperty('--spool-r', (0.62 + 0.38 * p).toFixed(3));
    time.textContent = fmt(audio.currentTime);
  }

  audio.addEventListener('timeupdate', paint);
  audio.addEventListener('play', () => el.classList.add('is-playing'));
  audio.addEventListener('pause', () => el.classList.remove('is-playing'));
  audio.addEventListener('ended', () => {
    el.classList.remove('is-playing');
    audio.currentTime = 0;
    paint();
  });
  audio.addEventListener('loadedmetadata', paint);

  playBtn.addEventListener('click', () => {
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  });
}

/* awaiting cassettes still like to be touched */
let nudged = false;
function nudge(el) {
  if (nudged) return;
  nudged = true;
  el.animate(
    [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-2.4deg)' }, { transform: 'rotate(1.6deg)' }, { transform: 'rotate(0)' }],
    { duration: 520, easing: 'ease-in-out' }
  );
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
