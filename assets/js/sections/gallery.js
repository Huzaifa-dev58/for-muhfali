/* gallery.js — Section II · the memory ribbon
   One continuous chain of small frameless photographs, strung edge-to-edge
   along a hand-shaped curve that ties a loop-knot in the middle — like
   memories threaded on a ribbon. No string is drawn: the photos themselves
   are the line. The chain is alive: it breathes when idle, ripples when
   touched, leans toward the pointer, and any frame can be picked up (tap)
   to be held closer while the others quietly step back.

   The ribbon also travels: drag it (or wheel horizontally) and the whole
   chain slides around the curve with inertia — a frame leaving one end
   re-enters at the other, so the memories scroll in an endless loop.

   The curve is built by integrating a heading profile — a gentle rise, a
   descending diagonal, one full cursive loop (the knot), then a rising
   crest that eases off the right edge — so tangents stay smooth by
   construction and every frame can rotate to sit exactly on the line. */

import { prefersReduced } from '../media.js';

const D2R = Math.PI / 180;
const LOOP_SWEEP = 385;      /* degrees of turning spent inside the knot  */
const LOOP_DIR = -1;         /* -1 = counter-clockwise knot (flip to mirror) */

export function initGallery(manifest) {
  const wrap = document.getElementById('s2');
  const stage = document.getElementById('stripStage');
  const strip = document.getElementById('strip');
  const hint = document.getElementById('stripHint');

  const photos = (manifest.photos || []).slice(0, 80);
  const hasPhotos = photos.length > 0;
  /* true shape of every photograph (width ÷ height), measured once the
     files arrive — every frame is cut to fit its own memory */
  const ratios = photos.map(() => 0.5625);
  /* magnet armed by any real mouse movement (robust on hybrid devices) */
  let magnet = matchMedia('(pointer: fine)').matches;

  /* ══ 1 · the curve ══════════════════════════════════════════ */

  let P = null;              /* dense polyline {x[], y[], cum[], len} */

  function smooth01(u) {
    const t = Math.min(1, Math.max(0, u));
    return t * t * (3 - 2 * t);
  }

  /* heading waypoints (t, ψ in degrees) — ψ measured screen-down */
  function makeProfile(fL, mobile) {
    const f1 = (1 - fL) * (mobile ? 0.44 : 0.47);   /* lead-in  */
    const f2 = 1 - fL - f1;                          /* lead-out */
    const wp = [
      [0, -8],
      [f1 * 0.3, -12],
      [f1 * 0.72, 20],
      [f1, 45],
    ];
    const seg = 7;                                   /* near-linear turning */
    for (let j = 1; j <= seg; j++) {
      wp.push([f1 + (j / seg) * fL, 45 + LOOP_DIR * LOOP_SWEEP * (j / seg)]);
    }
    const exit = 45 + LOOP_DIR * LOOP_SWEEP;         /* ≡ +20° */
    wp.push(
      [f1 + fL + f2 * 0.10, exit - 35],
      [f1 + fL + f2 * 0.30, exit - 50],
      [f1 + fL + f2 * 0.62, exit - 42],
      [1, exit - 24],
    );
    return wp;
  }

  function integrate(wp) {
    const N = 1800;
    const xs = new Float64Array(N + 1), ys = new Float64Array(N + 1);
    let x = 0, y = 0;
    for (let k = 0; k < N; k++) {
      const t = k / N;
      let j = 0;
      while (j < wp.length - 2 && wp[j + 1][0] < t) j++;
      const [t0, p0] = wp[j], [t1, p1] = wp[j + 1];
      const psi = (p0 + (p1 - p0) * smooth01((t - t0) / (t1 - t0))) * D2R;
      const ds = 1 / N;
      x += Math.cos(psi) * ds;
      y += Math.sin(psi) * ds;
      xs[k + 1] = x; ys[k + 1] = y;
    }
    return { xs, ys, N };
  }

  function buildCurve() {
    const W = Math.max(stage.clientWidth, 300);
    const H = Math.max(stage.clientHeight, 460);
    const mobile = W < 720;
    const T0 = mobile ? 40 : 56;
    const Rtarget = mobile ? 2.1 * T0 : 2.5 * T0;

    let fL = mobile ? 0.44 : 0.30;
    let raw = null, scale = 1;

    for (let iter = 0; iter < 5; iter++) {
      raw = integrate(makeProfile(fL, mobile));
      let nx = Infinity, ny = Infinity, mx = -Infinity, my = -Infinity;
      for (let k = 0; k <= raw.N; k++) {
        if (raw.xs[k] < nx) nx = raw.xs[k];
        if (raw.ys[k] < ny) ny = raw.ys[k];
        if (raw.xs[k] > mx) mx = raw.xs[k];
        if (raw.ys[k] > my) my = raw.ys[k];
      }
      const bw = Math.max(mx - nx, 1e-6), bh = Math.max(my - ny, 1e-6);
      const margin = 2.6 * T0;
      scale = Math.min((W + 2 * margin) / bw, (H * 0.62) / bh);
      const Rfit = (fL / (LOOP_SWEEP * D2R)) * scale;
      const err = Rtarget / Rfit;
      if (err > 0.96 && err < 1.04) break;
      fL = Math.min(0.60, Math.max(0.16, fL * err));
    }

    /* scale + recentre: the KNOT is the hero — anchor its centroid at
       (W/2, ~53% height), then nudge back if the curve leaves the stage */
    const prof = makeProfile(fL, mobile);
    const f1 = prof[3][0], fLb = prof[10][0] - prof[3][0];
    let cxr = 0, cyr = 0, cn = 0;
    for (let k = 0; k <= raw.N; k++) {
      const t = k / raw.N;
      if (t > f1 + 0.12 * fLb && t < f1 + 0.88 * fLb) { cxr += raw.xs[k]; cyr += raw.ys[k]; cn++; }
    }
    cxr /= Math.max(1, cn); cyr /= Math.max(1, cn);

    let ox = W / 2 - cxr * scale;
    let oy = H * 0.53 - cyr * scale;

    let ny = Infinity, my = -Infinity;
    for (let k = 0; k <= raw.N; k++) {
      ny = Math.min(ny, raw.ys[k]); my = Math.max(my, raw.ys[k]);
    }
    const top = ny * scale + oy, bot = my * scale + oy;
    if (top < H * 0.13) oy += H * 0.13 - top;
    if (bot > H * 0.9) oy -= bot - H * 0.9;

    const n = raw.N + 1;
    const xs = new Float64Array(n), ys = new Float64Array(n), cum = new Float64Array(n);
    for (let k = 0; k < n; k++) { xs[k] = raw.xs[k] * scale + ox; ys[k] = raw.ys[k] * scale + oy; }
    for (let k = 1; k < n; k++) {
      cum[k] = cum[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]);
    }
    P = { xs, ys, cum, len: cum[n - 1], n, W, H, mobile, T: T0 };
  }

  function pointAt(s) {
    s = Math.min(Math.max(s, 0), P.len);
    let lo = 0, hi = P.n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (P.cum[mid] < s) lo = mid + 1; else hi = mid;
    }
    const i = Math.max(1, lo);
    const s0 = P.cum[i - 1], s1 = P.cum[i];
    const u = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
    return {
      x: P.xs[i - 1] + (P.xs[i] - P.xs[i - 1]) * u,
      y: P.ys[i - 1] + (P.ys[i] - P.ys[i - 1]) * u,
    };
  }

  function angleAt(s) {
    const a = pointAt(Math.max(0, s - 2.5));
    const b = pointAt(Math.min(P.len, s + 2.5));
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  /* any arc-length, wrapped into the closed loop of the ribbon */
  function wrapS(s) {
    const L = P.len;
    return ((s % L) + L) % L;
  }

  function turnPerArc(s, w) {  /* |dθ| over one tile — drives tighter overlap */
    let a = angleAt(Math.max(0, s - w / 2));
    let b = angleAt(Math.min(P.len, s + w / 2));
    let d = Math.abs(b - a) / D2R;
    if (d > 180) d = 360 - d;
    return d;
  }

  /* ══ 2 · the chain of frames ════════════════════════════════ */

  let tiles = [];
  const rand = (i) => {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const AWAIT_LINES = [
    'a memory, on its way',
    'this frame is still empty',
    'a photograph will live here',
    'waiting for a moment',
  ];

  function sizeOf(i) {
    const base = P.T * (0.9 + 0.2 * rand(i));
    if (hasPhotos) {
      /* portrait prints on the ribbon — each frame takes its own
         photograph's shape, so nothing gets cropped away */
      const w = base * 0.86;
      return { w, h: w / ratios[i % photos.length] };
    }
    if (rand(i + 911) > 0.87) return { w: base * 1.3, h: base * 0.82 };  /* landscape */
    return { w: base, h: base * (0.92 + 0.14 * rand(i + 57)) };
  }

  function buildTiles(animateEntrance) {
    strip.innerHTML = '';
    tiles = [];

    const list = [];
    let s = P.T * 0.9, i = 0;
    while (s < P.len - P.T * 0.5 && i < 64) {
      const { w, h } = sizeOf(i);
      const p = pointAt(s);
      list.push({ i, s, w, h, x: p.x, y: p.y, ang: angleAt(s) });
      const dth = turnPerArc(s, w);
      const pack = Math.min(0.95, Math.max(0.73, 0.925 - dth * 0.0055));
      s += (w + sizeOf(i + 1).w) * 0.5 * pack;
      i++;
    }

    for (const t of list) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tile';
      el.dataset.i = t.i;
      el.style.setProperty('--w', t.w.toFixed(1) + 'px');
      el.style.setProperty('--h', t.h.toFixed(1) + 'px');

      const ph = hasPhotos ? photos[t.i % photos.length] : null;
      if (ph) {
        el.classList.add('tile--photo');
        el.setAttribute('aria-label', ph.caption || `memory number ${t.i + 1}`);
        el.innerHTML = `<span class="tile-img"><img alt="" loading="lazy" src="${ph.src}"></span>` +
          `<span class="tile-cap"></span>`;
        el.querySelector('.tile-cap').textContent =
          ph.caption || `memory nº ${String(t.i + 1).padStart(2, '0')}`;
      } else {
        el.classList.add('tile--empty');
        el.setAttribute('aria-label', `empty memory frame ${t.i + 1}`);
        el.innerHTML = `<span class="tile-img"></span><span class="tile-cap"></span>`;
        el.querySelector('.tile-cap').textContent = AWAIT_LINES[t.i % AWAIT_LINES.length];
      }

      Object.assign(t, {
        el,
        k: 1, ox: 0, oy: 0, rot: 0, op: animateEntrance ? 0 : 1,
        enter: animateEntrance ? 0 : 1,
      });
      /* captions must read horizontally even when the frame sits sideways;
         frames whose local "down" points screen-up get their caption flipped */
      el.style.setProperty('--counter', (-t.ang).toFixed(4) + 'rad');
      if (Math.abs(t.ang) > Math.PI / 2) el.classList.add('cap-up');
      strip.appendChild(el);
      tiles.push(t);
    }
    state.active = -1;
  }

  /* ══ 3 · the living loop ════════════════════════════════════ */

  const state = {
    visible: false, entered: false, enterT0: 0,
    active: -1, ripples: [],
    pointer: { x: -9999, y: -9999 },
    raf: 0, lastT: 0, still: 0,
    scroll: 0, vel: 0, dragging: false,
  };

  function wake() {
    if (state.visible && !state.raf) {
      state.lastT = performance.now();
      state.raf = requestAnimationFrame(tick);
    }
  }

  const easeOutBack = (u) => {
    const c = 1.70158;
    const v = u - 1;
    return 1 + (c + 1) * v * v * v + c * v * v;
  };

  function tick(t) {
    state.raf = 0;
    const dt = Math.min(50, Math.max(1, t - state.lastT));
    state.lastT = t;

    /* the travelling chain — inertia carries it around the loop */
    if (!state.dragging && Math.abs(state.vel) > 0.02) {
      state.scroll += state.vel * dt;
      state.vel *= Math.exp(-dt / 520);
      if (Math.abs(state.vel) < 0.02) state.vel = 0;
    }
    state.scroll = wrapS(state.scroll);

    let maxD = 0;
    const nowActive = state.active;
    state.ripples = state.ripples.filter((r) => t - r.t0 < 2400);

    for (const tile of tiles) {
      /* where this frame sits on the ribbon now that the chain has drifted */
      const cs = wrapS(tile.s + state.scroll);
      const p = pointAt(cs);
      tile.x = p.x; tile.y = p.y; tile.ang = angleAt(cs);

      /* entrance — frames strung one by one along the ribbon */
      if (state.entered && tile.enter < 1) {
        const e = Math.min(1, Math.max(0, (t - state.enterT0 - tile.i * 42) / 560));
        const target = prefersReduced ? (e > 0 ? 1 : 0) : easeOutBack(e);
        tile.enter += (target - tile.enter) * 0.35;
        if (e >= 1 && Math.abs(1 - tile.enter) < 0.002) tile.enter = 1;
      }
      const enter = tile.enter;

      let kT = 1, oxT = 0, oyT = 0, rotT = 0, opT = 1;

      /* idle breath — the ribbon is never quite still */
      if (!prefersReduced && nowActive < 0) {
        oyT += Math.sin(t / 1240 + tile.i * 0.83) * 2.4;
        oxT += Math.sin(t / 1520 + tile.i * 0.31 + 2) * 1.5;
        rotT += Math.sin(t / 1780 + tile.i * 0.47) * 1.15;
      }

      /* magnetic pull toward the pointer (armed by mouse events) */
      if (magnet && !prefersReduced && nowActive < 0 && state.pointer.x > -999) {
        const dx = state.pointer.x - tile.x, dy = state.pointer.y - tile.y;
        const d = Math.hypot(dx, dy);
        const R = Math.max(170, P.T * 3.8);
        if (d < R && d > 0.001) {
          const f = 1 - d / R, f2 = f * f;
          kT += 0.38 * f;
          oxT += (dx / d) * 12 * f2;
          oyT += (dy / d) * 12 * f2;
          rotT += (dx >= 0 ? 1 : -1) * 7 * f2;
        }
      }

      /* tap ripples travelling through the chain */
      if (!prefersReduced) {
        for (const r of state.ripples) {
          const age = t - r.t0;
          const front = age * 0.5;
          let dArc = Math.abs(cs - r.s);
          if (dArc > P.len * 0.5) dArc = P.len - dArc;   /* wrap-aware */
          const g = Math.exp(-((dArc - front) ** 2) / (2 * 70 * 70));
          if (g > 0.01) {
            const decay = Math.exp(-age / 900);
            const amp = 13 * g * decay;
            oxT += Math.cos(tile.ang + Math.PI / 2) * amp;
            oyT += Math.sin(tile.ang + Math.PI / 2) * amp;
            kT += 0.13 * g * decay;
          }
        }
      }

      /* the held frame stands tall, the others step back */
      if (tile.i === nowActive) {
        kT = P.mobile ? 1.95 : 2.05;
        rotT = 0; oxT = 0; oyT = 0;
        /* caption stays readable while the frame travels the loop */
        tile.el.style.setProperty('--counter', (-tile.ang).toFixed(4) + 'rad');
        tile.el.classList.toggle('cap-up', Math.abs(tile.ang) > Math.PI / 2);
      } else if (nowActive >= 0) {
        kT *= 0.88;
        opT = 0.34;
      }

      /* smooth pursuit of the targets */
      const f = 1 - Math.exp(-dt / (prefersReduced ? 40 : 90));
      tile.k += (kT - tile.k) * f;
      tile.ox += (oxT - tile.ox) * f;
      tile.oy += (oyT - tile.oy) * f;
      tile.rot += (rotT - tile.rot) * f;
      tile.op += (opT - tile.op) * f;
      maxD = Math.max(maxD, Math.abs(kT - tile.k), Math.abs(oxT - tile.ox) * 0.1,
        Math.abs(oyT - tile.oy) * 0.1, Math.abs(opT - tile.op));

      /* dissolve towards the ribbon's ends so the loop wraps invisibly */
      const fadeLen = P.T * 3;
      const edge = cs < fadeLen ? cs / fadeLen
        : cs > P.len - fadeLen ? (P.len - cs) / fadeLen : 1;
      const op = tile.op * edge * Math.min(1, enter * 2.2);
      if (op < 0.999) tile.el.style.opacity = op.toFixed(3);
      else tile.el.style.opacity = '';
      tile.el.style.transform =
        `translate(${(tile.x + tile.ox - tile.w / 2).toFixed(1)}px,` +
        `${(tile.y + tile.oy - tile.h / 2).toFixed(1)}px) ` +
        `rotate(${(tile.ang + tile.rot * D2R).toFixed(3)}rad) ` +
        `scale(${(tile.k * (0.2 + 0.8 * enter) * (enter < 1 ? (0.5 + 0.5 * enter) : 1)).toFixed(3)})`;
      tile.el.style.zIndex = tile.i === nowActive ? 500 : 10 + tile.i;
    }

    /* keep running while there is life in the ribbon; sleep when still */
    const busy = state.ripples.length > 0 || tiles.some((t) => t.enter < 1) ||
      Math.abs(state.vel) > 0.02 || state.dragging ||
      (nowActive >= 0 && maxD > 0.001) || maxD > 0.0015;
    if (!prefersReduced && nowActive < 0) {
      state.raf = requestAnimationFrame(tick);      /* breath never sleeps */
    } else if (busy) {
      state.raf = requestAnimationFrame(tick);
    } else {
      state.raf = 0;                                /* fully settled → rest */
    }
  }

  /* ══ 4 · events ═════════════════════════════════════════════ */

  function setActive(i) {
    state.active = i;
    tiles.forEach((t) => t.el.classList.toggle('is-active', t.i === i));
    strip.classList.toggle('is-holding', i >= 0);   /* reveal the full ribbon while holding a memory */
    wake();
  }

  /* ── drag the ribbon: the chain travels around the loop forever ── */
  let pd = null;                 /* live pointer press, if any */
  let suppressClick = false;     /* a drag must never count as a tap */

  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pd = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX,
           lt: performance.now(), drag: false };
    state.vel = 0;               /* grabbing the ribbon stops the drift */
  });

  addEventListener('pointermove', (e) => {
    if (!pd || e.pointerId !== pd.id) return;
    if (!pd.drag && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) > 9) {
      pd.drag = true;
      state.dragging = true;
      stage.classList.add('is-dragging');
      hint.classList.add('is-gone');
    }
    if (pd.drag) {
      const step = e.clientX - pd.lx;
      pd.lx = e.clientX;
      const before = state.scroll;
      state.scroll -= step;      /* pull right → the chain runs back */
      const now = performance.now();
      const dtt = Math.max(1, now - pd.lt);
      state.vel = state.vel * 0.7 + ((state.scroll - before) / dtt) * 0.3;
      pd.lt = now;
      wake();
    }
  }, { passive: true });

  function endDrag(cancelled) {
    if (!pd) return;
    const wasDrag = pd.drag;
    pd = null;
    state.dragging = false;
    stage.classList.remove('is-dragging');
    if (wasDrag) {
      suppressClick = true;
      state.vel = (cancelled || prefersReduced) ? 0
        : Math.max(-2.8, Math.min(2.8, state.vel));
      wake();
    }
  }
  addEventListener('pointerup', (e) => { if (pd && e.pointerId === pd.id) endDrag(false); });
  addEventListener('pointercancel', (e) => { if (pd && e.pointerId === pd.id) endDrag(true); });

  /* horizontal wheel (trackpads, shift+wheel) drives the loop;
     the plain vertical wheel keeps scrolling the story itself */
  stage.addEventListener('wheel', (e) => {
    const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (!horiz && !e.shiftKey) return;
    e.preventDefault();
    state.vel = 0;
    state.scroll -= (horiz ? e.deltaX : e.deltaY) * 1.1;
    hint.classList.add('is-gone');
    wake();
  }, { passive: false });

  stage.addEventListener('click', (e) => {
    if (suppressClick) { suppressClick = false; return; }
    const el = e.target.closest('.tile');
    if (!el) { if (state.active >= 0) setActive(-1); return; }
    const i = +el.dataset.i;
    const tile = tiles[i];
    setActive(i);          /* the tapped memory is held closer */
    if (!prefersReduced && tile) state.ripples.push({ s: wrapS(tile.s + state.scroll), t0: performance.now() });
    /* …and shown whole — tap the background or Esc to let it go */
    if (tile && hasPhotos) openPop(photos[tile.i % photos.length], tile.i + 1);
    hint.classList.add('is-gone');
  });

  /* ── the preview: a memory held up to the light ──────────── */
  const pop = document.createElement('div');
  pop.className = 'memory-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-modal', 'true');
  pop.setAttribute('aria-label', 'Memory preview');
  pop.hidden = true;
  pop.innerHTML =
    '<figure class="memory-pop-card">' +
      '<span class="memory-pop-img"><img alt="" decoding="async"></span>' +
      '<figcaption class="memory-pop-cap"></figcaption>' +
      '<button class="memory-pop-x" type="button" aria-label="Close preview">✕</button>' +
    '</figure>';
  wrap.appendChild(pop);
  const popImg = pop.querySelector('.memory-pop-img img');
  const popCap = pop.querySelector('.memory-pop-cap');
  let popTimer = 0;

  function openPop(photo, num) {
    if (!photo) return;
    popImg.src = photo.src;
    popImg.alt = photo.caption || `memory number ${num}`;
    popCap.textContent = photo.caption || `memory nº ${String(num).padStart(2, '0')}`;
    clearTimeout(popTimer);
    pop.hidden = false;
    /* two frames, so the fade-in transition catches */
    requestAnimationFrame(() => requestAnimationFrame(() => pop.classList.add('on')));
  }

  function closePop() {
    pop.classList.remove('on');
    clearTimeout(popTimer);
    popTimer = setTimeout(() => { pop.hidden = true; }, 420);
  }

  pop.addEventListener('click', closePop);
  /* while a memory is held up, the page behind holds still */
  pop.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!pop.hidden) { closePop(); return; }
    if (state.active >= 0) setActive(-1);
  });

  stage.addEventListener('pointermove', (e) => {
    if (pd) return;                            /* a press is underway — no magnet */
    if (e.pointerType === 'touch') return;    /* fingers scroll, they don't magnet */
    magnet = true;
    const r = stage.getBoundingClientRect();
    state.pointer.x = e.clientX - r.left;
    state.pointer.y = e.clientY - r.top;
    wake();
  }, { passive: true });
  stage.addEventListener('pointerleave', () => {
    state.pointer.x = -9999; state.pointer.y = -9999;
  }, { passive: true });

  let rsz;
  addEventListener('resize', () => {
    clearTimeout(rsz);
    rsz = setTimeout(() => {
      /* keep the chain's place around the loop across the rebuild */
      const frac = P.len ? wrapS(state.scroll) / P.len : 0;
      buildCurve();
      state.scroll = frac * P.len;
      state.vel = 0;
      buildTiles(false);
      state.ripples = [];
      state.entered = true;
      tiles.forEach((t) => { t.enter = 1; t.op = 1; });
      wake();
    }, 180);
  }, { passive: true });

  const io = new IntersectionObserver((es) => {
    es.forEach((en) => {
      state.visible = en.isIntersecting;
      if (en.isIntersecting) {
        if (!state.entered) {
          state.entered = true;
          state.enterT0 = performance.now();
        }
        wake();
      } else if (state.raf) {
        cancelAnimationFrame(state.raf);
        state.raf = 0;
      }
    });
  }, { threshold: 0.12 });
  io.observe(stage);

  /* ── measure the true shape of every photograph, then re-string the
       chain so each frame fits its own memory ── */
  function measurePhotos() {
    if (!hasPhotos) return;
    let pending = photos.length;
    let final = false;            /* every photograph measured */
    const restring = () => {
      const held = state.active;
      buildTiles(true);
      state.ripples = [];
      if (state.entered) tiles.forEach((t) => { t.enter = 1; t.op = 1; });
      if (held >= 0 && held < tiles.length) setActive(held);
      wake();
    };
    photos.forEach((p, i) => {
      const im = new Image();
      im.fetchPriority = 'low';   /* the intro film keeps the road clear */
      im.onload = () => {
        if (im.naturalWidth && im.naturalHeight) ratios[i] = im.naturalWidth / im.naturalHeight;
        if (!--pending && !final) { final = true; restring(); }
      };
      im.onerror = () => { if (!--pending && !final) { final = true; restring(); } };
      im.src = p.src;
    });
    /* don't keep the ribbon waiting on one slow photo — re-string with
       whatever has arrived, then once more when every memory is measured */
    setTimeout(() => { if (!final) restring(); }, 2500);
  }

  /* ══ 5 · boot ═══════════════════════════════════════════════ */
  buildCurve();
  buildTiles(true);
  measurePhotos();
}
