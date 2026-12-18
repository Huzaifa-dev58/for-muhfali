/* voice.js — Section III
   Custom audio-message cards: real waveforms decoded with Web Audio,
   scrubbable canvas playback, speed toggle, one-voice-at-a-time bus.
   Two satellite slots wait for their imagery. */

import { createAudioBus } from '../media.js';

const bus = createAudioBus();
const PEAKS = 52;
const SPEEDS = [1, 1.25, 1.5, 2];

export function initVoice(manifest) {
  const cardsWrap = document.getElementById('voiceCards');
  const satRow = document.getElementById('satRow');

  const voices = manifest.voices || [];
  const ACCENTS = ['vc--crimson', 'vc--cobalt', 'vc--gold', 'vc--moss'];

  if (voices.length) {
    voices.slice(0, 12).forEach((v, i) => {
      cardsWrap.appendChild(buildVoiceCard(v, i, ACCENTS[i % ACCENTS.length]));
    });
  } else {
    for (let i = 0; i < 3; i++) {
      const el = document.createElement('article');
      el.className = 'voice-card is-awaiting';
      const bars = Array.from({ length: 9 }, (_, k) =>
        `<i style="height:${8 + ((k * 37) % 26)}px;animation-delay:${(k * 0.13).toFixed(2)}s"></i>`).join('');
      el.innerHTML = `
        <p class="vc-await"><b>voice note ${String(i + 1).padStart(2, '0')}</b>
        a recording of you will play here</p>
        <div class="vc-ghost" aria-hidden="true">
          <span class="vc-ghost-wave">${bars}</span>
          <span class="vc-ghost-play"></span>
        </div>`;
      cardsWrap.appendChild(el);
    }
  }

  /* swipe affordance */
  const hintEl = document.createElement('p');
  hintEl.className = 'voice-hint';
  hintEl.setAttribute('aria-hidden', 'true');
  hintEl.textContent = 'swipe for more';
  cardsWrap.parentElement.insertAdjacentElement('afterend', hintEl);

  /* ── satellite slots ── */
  const sats = manifest.satellites || [];
  for (let i = 0; i < 2; i++) {
    const sat = sats[i];
    const el = document.createElement('article');
    el.className = 'sat-card' + (sat ? '' : ' is-awaiting');
    el.innerHTML = `
      <div class="sat-img">${sat ? `<img src="${sat.src}" alt="" loading="lazy">` : ''}</div>
      <span class="sat-id">SAT — ${String(i + 1).padStart(2, '0')}</span>
      <div class="sat-orbit" aria-hidden="true"></div>
      <div class="sat-meta">
        <h4>${sat ? escapeHtml(sat.title || 'transmission') : 'awaiting transmission'}</h4>
        <p>${sat ? escapeHtml(sat.note || '') : 'a special signal will land here'}</p>
      </div>`;
    satRow.appendChild(el);
  }
}

function buildVoiceCard(v, index, accent) {
  const el = document.createElement('article');
  el.className = `voice-card ${accent}`;
  el.innerHTML = `
    <div class="vc-head">
      <span class="vc-tag">voice note ${String(index + 1).padStart(2, '0')}</span>
      <h3 class="vc-title"></h3>
      ${v.label ? `<span class="vc-label"></span>` : ''}
    </div>
    <canvas class="vc-wave" aria-label="Waveform, tap to play or seek"></canvas>
    <div class="vc-bar">
      <button class="vc-play" aria-label="Play">
        <svg class="ico-play" viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>
        <svg class="ico-pause" viewBox="0 0 24 24"><path d="M7 5h3.4v14H7zM13.6 5H17v14h-3.6z"/></svg>
      </button>
      <button class="vc-speed" aria-label="Playback speed">1×</button>
      <span class="vc-time">0:00</span>
    </div>`;
  el.querySelector('.vc-title').textContent = v.title || `voice note ${index + 1}`;
  const lab = el.querySelector('.vc-label');
  if (lab) lab.textContent = v.label;

  /* ── playback machinery ── */
  const audio = new Audio(v.src);
  audio.preload = 'metadata';
  audio.crossOrigin = 'anonymous';
  const canvas = el.querySelector('.vc-wave');
  const playBtn = el.querySelector('.vc-play');
  const speedBtn = el.querySelector('.vc-speed');
  const timeEl = el.querySelector('.vc-time');
  const accentColor = getComputedStyle(el).color;

  const state = { peaks: null, playing: false, speedIdx: 0, raf: 0 };

  const player = {
    stop() { audio.pause(); },
    onPlay(cb) { audio.addEventListener('play', cb); },
  };
  bus.register(player);

  /* decode real peaks once the section is near */
  const io = new IntersectionObserver(async (entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    try {
      const res = await fetch(v.src);
      const buf = await res.arrayBuffer();
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const audioBuf = await ctx.decodeAudioData(buf);
      state.peaks = extractPeaks(audioBuf, PEAKS);
      state.duration = audioBuf.duration;
      ctx.close();
      draw();
    } catch {
      state.peaks = null;
      draw();
    }
  }, { rootMargin: '400px' });
  io.observe(el);

  function extractPeaks(buffer, count) {
    const ch = buffer.getChannelData(0);
    const block = Math.floor(ch.length / count) || 1;
    const peaks = [];
    for (let i = 0; i < count; i++) {
      let max = 0;
      const start = i * block;
      for (let j = 0; j < block; j += 24) {
        const val = Math.abs(ch[start + j] || 0);
        if (val > max) max = val;
      }
      peaks.push(max);
    }
    const norm = Math.max(...peaks) || 1;
    return peaks.map((p) => Math.max(0.08, p / norm));
  }

  function draw() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w) return;
    if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    const peaks = state.peaks || Array.from({ length: PEAKS }, (_, i) => 0.25 + 0.18 * Math.sin(i * 0.9));
    const dur = state.duration || audio.duration || 0;
    const prog = dur && isFinite(audio.currentTime) ? audio.currentTime / dur : 0;
    const mid = h / 2;
    const gap = 3;
    const bw = (w - gap * (PEAKS - 1)) / PEAKS;

    for (let i = 0; i < PEAKS; i++) {
      const x = i * (bw + gap);
      const bh = Math.max(3, peaks[i] * (h - 8));
      const played = (i + 0.5) / PEAKS <= prog;
      c.fillStyle = played ? accentColor : '#ddd2bd';
      const pulse = state.playing && Math.abs((i + .5) / PEAKS - prog) < 0.06 ? 1.14 : 1;
      const bh2 = Math.min(h - 4, bh * pulse);
      roundBar(c, x, mid - bh2 / 2, bw, bh2, bw / 2);
    }
    /* playhead */
    if (dur) {
      c.fillStyle = 'rgba(60, 48, 36, .55)';
      c.fillRect(Math.round(prog * w), 3, 1.5, h - 6);
    }
  }

  function roundBar(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else c.rect(x, y, w, h);
    c.fill();
  }

  function tick() {
    if (!state.playing) return;
    draw();
    updateTime();
    state.raf = requestAnimationFrame(tick);
  }
  const fmt = (s) => {
    if (!isFinite(s)) return '0:00';
    s = Math.round(s);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  function updateTime() {
    const dur = state.duration || audio.duration || 0;
    timeEl.textContent = `${fmt(audio.currentTime)} / ${fmt(dur)}`;
  }

  audio.addEventListener('play', () => {
    state.playing = true;
    el.classList.add('is-playing');
    tick();
  });
  const pause = () => {
    state.playing = false;
    el.classList.remove('is-playing');
    cancelAnimationFrame(state.raf);
    draw(); updateTime();
  };
  audio.addEventListener('pause', pause);
  audio.addEventListener('ended', () => { audio.currentTime = 0; pause(); });
  audio.addEventListener('loadedmetadata', () => { updateTime(); draw(); });

  playBtn.addEventListener('click', () => {
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  });

  speedBtn.addEventListener('click', () => {
    state.speedIdx = (state.speedIdx + 1) % SPEEDS.length;
    const s = SPEEDS[state.speedIdx];
    audio.playbackRate = s;
    speedBtn.textContent = `${s}×`;
  });

  /* scrub / seek by touch */
  let scrubbing = false;
  const seekAt = (clientX) => {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const dur = state.duration || audio.duration || 0;
    if (dur) audio.currentTime = ratio * dur;
    draw();
  };
  canvas.addEventListener('pointerdown', (e) => {
    scrubbing = true;
    canvas.setPointerCapture(e.pointerId);
    seekAt(e.clientX);
  });
  canvas.addEventListener('pointermove', (e) => { if (scrubbing) seekAt(e.clientX); });
  canvas.addEventListener('pointerup', () => { scrubbing = false; });

  addEventListener('resize', () => draw(), { passive: true });
  draw();

  return el;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
