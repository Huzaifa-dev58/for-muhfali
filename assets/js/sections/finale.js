/* finale.js — Section VI
   The emotional close: a drift of embers/butterflies in the film's palette,
   then the final words arrive line by line. Text comes from media/final/*.txt
   (blank line = a quiet beat); until then a soft structural placeholder plays. */

import { loadText, prefersReduced } from '../media.js';

export async function initFinale(manifest) {
  const section = document.getElementById('s6');
  const canvas = document.getElementById('finaleCanvas');
  const linesEl = document.getElementById('finaleLines');
  const foot = document.getElementById('finaleFoot');

  const raw = await loadText(manifest.finalMessage);
  const lines = raw
    ? raw.split(/\n/).map((l) => l.trim())
    : ['the final words will live here'];
  /* group: a small tag line directly under its line, blank = beat */
  const seq = [];
  for (const line of lines) {
    if (!line) { seq.push({ beat: true }); continue; }
    if (line.startsWith('~')) seq.push({ text: line.slice(1).trim(), small: true });
    else seq.push({ text: line });
  }

  linesEl.innerHTML = seq
    .map((s) =>
      s.beat
        ? ''
        : `<p class="${s.small ? 'small' : ''} ${/muhfali|love|forever/i.test(s.text) ? 'is-glow' : ''}">${escapeHtml(s.text)}</p>`
    )
    .join('');

  const paras = [...linesEl.querySelectorAll('p')];

  /* ── the drift: tiny glowing motes in the film's palette ── */
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, running = false, motes = [];
  const COLORS = ['rgba(244,234,217,', 'rgba(208,52,44,', 'rgba(122,146,240,'];

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = section.clientWidth; H = section.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!motes.length) {
      const n = innerWidth < 720 ? 26 : 42;
      motes = Array.from({ length: n }, () => spawn());
    }
  }
  function spawn(fromBottom) {
    return {
      x: Math.random() * W,
      y: fromBottom ? H + 10 + Math.random() * 30 : Math.random() * H,
      r: 1 + Math.random() * 2.1,
      v: 0.14 + Math.random() * 0.4,
      drift: (Math.random() - 0.5) * 0.22,
      c: COLORS[(Math.random() * COLORS.length) | 0],
      a: 0.4 + Math.random() * 0.5,
      tw: Math.random() * Math.PI * 2,
      twS: 0.006 + Math.random() * 0.014,
    };
  }
  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y -= m.v;
      m.x += m.drift + Math.sin(m.y * 0.01) * 0.08;
      m.tw += m.twS;
      if (m.y < -10) motes[i] = spawn(true);
      const alpha = m.a * (0.55 + 0.45 * Math.sin(m.tw));
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 5);
      g.addColorStop(0, m.c + alpha + ')');
      g.addColorStop(1, m.c + '0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = m.c + Math.min(1, alpha + 0.25) + ')';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }

  resize();
  addEventListener('resize', resize, { passive: true });

  /* ── the reveal ── */
  let played = false;
  async function play() {
    played = true;
    paras.forEach((p) => p.classList.remove('shown'));
    foot.classList.remove('shown');
    await wait(400);
    let delay = 0;
    let pi = 0;
    for (const node of seq) {
      if (node.beat) { delay += 650; continue; }
      const el = paras[pi++];
      if (el) {
        setTimeout(() => el.classList.add('shown'), delay);
        delay += node.small ? 350 : 1150;
      }
    }
    setTimeout(() => foot.classList.add('shown'), delay + 300);
  }

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        running = !prefersReduced;
        if (running) frame();
        if (!played) play();
      } else {
        running = false;
      }
    }
  }, { threshold: 0.35 });
  io.observe(section);

  document.getElementById('finaleReplay').addEventListener('click', () => play());
  document.getElementById('finaleTop').addEventListener('click', () => {
    scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
