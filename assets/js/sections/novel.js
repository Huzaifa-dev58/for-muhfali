/* novel.js — Section V
   A real little book: measured pagination, drop caps, page turns,
   bookmarks on silk ribbons, highlighter / underline / margin comments
   on text selection — all persisted in localStorage. */

import { loadText, prefersReduced } from '../media.js';

const LS = {
  ann: 'mf-novel-annotations',
  bm: 'mf-novel-bookmarks',
  pos: 'mf-novel-position',
};

export async function initNovel(manifest) {
  const section = document.getElementById('s5');
  const cover = document.getElementById('bookCover');
  const reader = document.getElementById('reader');
  const pageEl = document.getElementById('pageA');
  const prevBtn = document.getElementById('prevPage');
  const nextBtn = document.getElementById('nextPage');
  const indicator = document.getElementById('pageIndicator');
  const progressBar = document.getElementById('readerProgressBar');
  const bookmarkBtn = document.getElementById('bookmarkBtn');
  const drawer = document.getElementById('bookDrawer');
  const drawerBtn = document.getElementById('drawerBtn');
  const drawerList = document.getElementById('drawerList');
  const ribbonRack = document.getElementById('ribbonRack');
  const selToolbar = document.getElementById('selToolbar');
  const notePop = document.getElementById('notePop');
  const noteText = document.getElementById('noteText');

  const txt = await loadText(manifest.novel);
  if (!txt) return; // closed-cover empty state stays in place

  /* ── parse into blocks with global offsets ── */
  const rawBlocks = txt.replace(/\r\n?/g, '\n').split(/\n\s*\n/)
    .map((s) => s.trim()).filter(Boolean);
  const blocks = [];
  let norm = '';
  for (const rb of rawBlocks) {
    const type = /^###\s/.test(rb) ? 'h3' : /^##\s/.test(rb) ? 'h2' : /^#\s/.test(rb) ? 'h1' : 'p';
    const text = rb.replace(/^#{1,3}\s+/, '').replace(/\n+/g, ' ');
    blocks.push({ type, text, start: norm.length, end: norm.length + text.length, opener: false });
    norm += text + '\n\n';
  }
  let afterHeading = true;
  for (const b of blocks) {
    if (b.type === 'p' && afterHeading) { b.opener = true; afterHeading = false; }
    if (b.type === 'h1' || b.type === 'h2') afterHeading = true;
  }
  const totalChars = norm.length;

  /* ── persisted state ── */
  const store = {
    get(k, fb) { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  let annotations = store.get(LS.ann, []);
  let bookmarks = store.get(LS.bm, []);

  /* ── open the book ── */
  cover.hidden = true;
  reader.hidden = false;

  /* ── pagination by live measurement ── */
  let pages = [];
  let pageIndex = 0;
  let turning = false;

  const fits = () => pageEl.scrollHeight <= pageEl.clientHeight;

  function makeBlockEl(b, s, e) {
    const el = document.createElement(b.type === 'p' ? 'p' : b.type);
    el.dataset.s = String(s);
    const text = b.text.slice(s - b.start, e - b.start);
    let html = '';
    let pos = s;
    const overlapping = annotations
      .filter((a) => a.start < e && a.end > s)
      .sort((x, y) => x.start - y.start);
    for (const a of overlapping) {
      const aS = Math.max(a.start, s), aE = Math.min(a.end, e);
      if (aS < pos) continue; // nested — outer wins
      if (aS > pos) html += esc(text.slice(pos - s, aS - s));
      const inner = esc(text.slice(aS - s, aE - s));
      if (a.kind === 'highlight') html += `<mark class="hl hl-${a.color}" data-id="${a.id}">${inner}</mark>`;
      else if (a.kind === 'underline') html += `<u class="nd" data-id="${a.id}">${inner}</u>`;
      else html += `<u class="nt" data-id="${a.id}">${inner}</u>`;
      if (a.note) html += `<button class="cm-anch" data-id="${a.id}" aria-label="Note"></button>`;
      pos = aE;
    }
    html += esc(text.slice(Math.min(pos, e) - s));
    el.innerHTML = html;
    if (b.type === 'p' && b.opener && s === b.start) el.classList.add('opener');
    return el;
  }

  function sentenceCuts(b, from) {
    const cuts = [];
    const rel = b.text.slice(from - b.start);
    const re = /[^.!?…]*[.!?…]+["'”’)]*\s*/g;
    let m, acc = 0;
    while ((m = re.exec(rel)) !== null) {
      acc += m[0].length;
      if (acc > 40) cuts.push(from + acc);
    }
    return cuts;
  }

  function paginate() {
    pages = [];
    let cur = [];
    pageEl.innerHTML = '';

    for (let bi = 0; bi < blocks.length; bi++) {
      const b = blocks[bi];
      let start = b.start;
      let first = true;

      while (start < b.end) {
        if (b.type === 'h1' && first && cur.length) { // chapters begin fresh pages
          pages.push(cur); cur = []; pageEl.innerHTML = '';
        }
        const el = makeBlockEl(b, start, b.end);
        pageEl.appendChild(el);
        if (fits()) {
          cur.push({ bi, s: start, e: b.end });
          break;
        }
        if (cur.length) { // flush this page, retry the block alone
          pages.push(cur); cur = []; pageEl.innerHTML = '';
          continue;
        }
        /* block alone is too tall → split at sentence seams */
        pageEl.removeChild(el);
        const cuts = sentenceCuts(b, start);
        let lo = 0, hi = cuts.length - 1, cut = -1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          const probe = makeBlockEl(b, start, cuts[mid]);
          pageEl.appendChild(probe);
          if (fits()) { cut = mid; pageEl.removeChild(probe); lo = mid + 1; }
          else { pageEl.removeChild(probe); hi = mid - 1; }
        }
        if (cut < 0) { // one sentence taller than a page — give it a page anyway
          pageEl.appendChild(makeBlockEl(b, start, b.end));
          cur.push({ bi, s: start, e: b.end });
          pages.push(cur); cur = []; pageEl.innerHTML = '';
          break;
        }
        pageEl.appendChild(makeBlockEl(b, start, cuts[cut]));
        cur.push({ bi, s: start, e: cuts[cut] });
        pages.push(cur); cur = []; pageEl.innerHTML = '';
        start = cuts[cut];
        first = false;
      }
    }
    if (cur.length) pages.push(cur);
    if (!pages.length) pages = [[{ bi: 0, s: 0, e: 0 }]];
  }

  function renderPage(i) {
    pageEl.innerHTML = pages[i].map((it) => makeBlockEl(blocks[it.bi], it.s, it.e).outerHTML).join('');
    indicator.textContent = `${i + 1} / ${pages.length}`;
    progressBar.style.width = `${((i + 1) / pages.length) * 100}%`;
    prevBtn.disabled = i === 0;
    nextBtn.disabled = i === pages.length - 1;
    const pageStart = pages[i][0].s;
    bookmarkBtn.classList.toggle('is-on', bookmarks.some((bm) => pageHasOffset(i, bm.offset)));
    paintRibbons();
    store.set(LS.pos, pageStart);
  }

  function goTo(i, dir = 1) {
    if (i < 0 || i >= pages.length || turning) return;
    clearSelectionUI();
    if (prefersReduced) { pageIndex = i; renderPage(i); return; }
    turning = true;
    const outCls = dir > 0 ? 'is-leaving-next' : 'is-leaving-prev';
    const inCls = dir > 0 ? 'is-entering-next' : 'is-entering-prev';
    pageEl.classList.add(outCls);
    setTimeout(() => {
      pageIndex = i;
      renderPage(i);
      pageEl.classList.remove(outCls);
      pageEl.classList.add(inCls);
      setTimeout(() => { pageEl.classList.remove(inCls); turning = false; }, 330);
    }, 170);
  }

  /* ── offsets ↔ pages ── */
  function pageForOffset(off) {
    for (let i = 0; i < pages.length; i++) if (pageHasOffset(i, off)) return i;
    return pages.length - 1;
  }
  function pageHasOffset(i, off) {
    const pg = pages[i];
    return pg.some((it) => it.s <= off && off < it.e) || (i === pages.length - 1 && off >= pg[pg.length - 1].e);
  }

  /* ── selection → annotations ── */
  let sel = null; // {s, e}

  function globalOffsetFrom(node, offset) {
    const blockEl = node.parentElement?.closest('p, h1, h2, h3');
    if (!blockEl || !pageEl.contains(blockEl)) return null;
    const r = document.createRange();
    r.selectNodeContents(blockEl);
    try { r.setEnd(node, offset); } catch { return null; }
    return Number(blockEl.dataset.s) + r.toString().length;
  }

  function readSelection() {
    const s = window.getSelection();
    if (!s || s.isCollapsed || s.rangeCount === 0) return null;
    const range = s.getRangeAt(0);
    if (!pageEl.contains(range.commonAncestorContainer)) return null;
    const a = globalOffsetFrom(range.startContainer, range.startOffset);
    const b = globalOffsetFrom(range.endContainer, range.endOffset);
    if (a === null || b === null || a === b) return null;
    return { s: Math.min(a, b), e: Math.max(a, b) };
  }

  function showSelToolbar() {
    const s = window.getSelection();
    if (!s || s.isCollapsed) return hideSelToolbar();
    const rect = s.getRangeAt(0).getBoundingClientRect();
    const secRect = section.getBoundingClientRect();
    selToolbar.hidden = false;
    requestAnimationFrame(() => {
      const tw = selToolbar.offsetWidth;
      let x = rect.left - secRect.left + rect.width / 2 - tw / 2;
      x = Math.max(10, Math.min(x, secRect.width - tw - 10));
      let y = rect.bottom - secRect.top + 10;
      if (y + 52 > secRect.height) y = rect.top - secRect.top - 54;
      selToolbar.style.left = `${x}px`;
      selToolbar.style.top = `${y}px`;
      selToolbar.classList.add('is-shown');
    });
  }
  function hideSelToolbar() {
    selToolbar.classList.remove('is-shown');
    setTimeout(() => { if (!selToolbar.classList.contains('is-shown')) selToolbar.hidden = true; }, 220);
  }

  document.addEventListener('selectionchange', () => {
    clearTimeout(showSelToolbar._t);
    showSelToolbar._t = setTimeout(() => {
      const r = readSelection();
      if (r) { sel = r; showSelToolbar(); }
      else hideSelToolbar();
    }, 180);
  });

  function applyAnnotation(kind, color, note) {
    if (!sel) return;
    annotations.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      start: sel.s, end: sel.e, kind, color: color || 'gold', note: note || null,
    });
    annotations.sort((x, y) => x.start - y.start);
    store.set(LS.ann, annotations);
    renderPage(pageIndex);
    buildDrawer();
    clearSelectionUI();
  }

  function removeIntersecting() {
    if (!sel) return;
    annotations = annotations.filter((a) => !(a.start < sel.e && a.end > sel.s));
    store.set(LS.ann, annotations);
    renderPage(pageIndex);
    buildDrawer();
    clearSelectionUI();
  }

  function clearSelectionUI() {
    window.getSelection?.().removeAllRanges?.();
    sel = null;
    hideSelToolbar();
    hideNotePop();
  }

  selToolbar.querySelectorAll('.swatch').forEach((b) => {
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.addEventListener('click', () => applyAnnotation('highlight', b.dataset.hl));
  });
  for (const [id, fn] of [
    ['selUnderline', () => applyAnnotation('underline', null)],
    ['selComment', () => openNotePop(null)],
    ['selRemove', removeIntersecting],
  ]) {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', (e) => e.preventDefault());
    el.addEventListener('click', fn);
  }

  /* ── comment popover ── */
  let editingAnn = null;
  function openNotePop(ann) {
    editingAnn = ann;
    noteText.value = ann?.note || '';
    notePop.hidden = false;
    requestAnimationFrame(() => {
      notePop.classList.add('is-shown');
      noteText.focus();
    });
  }
  function hideNotePop() {
    notePop.classList.remove('is-shown');
    setTimeout(() => { if (!notePop.classList.contains('is-shown')) notePop.hidden = true; }, 250);
  }
  document.getElementById('noteSave').addEventListener('click', () => {
    if (editingAnn) {
      editingAnn.note = noteText.value.trim() || null;
      store.set(LS.ann, annotations);
      renderPage(pageIndex);
      buildDrawer();
    } else {
      applyAnnotation('note', null, noteText.value.trim() || null);
    }
    hideNotePop();
  });
  document.getElementById('noteDelete').addEventListener('click', () => {
    if (editingAnn) {
      annotations = annotations.filter((a) => a.id !== editingAnn.id);
      store.set(LS.ann, annotations);
      renderPage(pageIndex);
      buildDrawer();
    }
    hideNotePop();
  });

  /* margin-note anchor click */
  pageEl.addEventListener('click', (e) => {
    const anch = e.target.closest('.cm-anch');
    if (anch) {
      const ann = annotations.find((a) => a.id === anch.dataset.id);
      if (ann) openNotePop(ann);
    }
  });

  /* ── bookmarks ── */
  bookmarkBtn.addEventListener('click', () => {
    const off = pages[pageIndex][0].s;
    const existing = bookmarks.findIndex((bm) => pageHasOffset(pageIndex, bm.offset));
    if (existing >= 0) {
      bookmarks.splice(existing, 1);
    } else {
      bookmarks.push({ id: Date.now().toString(36), offset: off });
      bookmarks.sort((x, y) => x.offset - y.offset);
    }
    store.set(LS.bm, bookmarks);
    renderPage(pageIndex);
    buildDrawer();
  });

  function paintRibbons() {
    ribbonRack.innerHTML = '';
    bookmarks.slice(0, 9).forEach((bm) => {
      const r = document.createElement('button');
      r.className = 'ribbon' + (pageHasOffset(pageIndex, bm.offset) ? ' is-here' : '');
      r.style.animation = 'none';
      r.title = 'return to bookmark';
      r.setAttribute('aria-label', 'Go to bookmark');
      r.addEventListener('click', () => goTo(pageForOffset(bm.offset), pageForOffset(bm.offset) > pageIndex ? 1 : -1));
      ribbonRack.appendChild(r);
    });
  }

  /* ── notes drawer ── */
  function buildDrawer() {
    drawerList.innerHTML = '';
    const items = [
      ...bookmarks.map((bm) => ({ kind: 'bm', off: bm.offset, id: bm.id })),
      ...annotations.map((a) => ({ kind: 'ann', off: a.start, a })),
    ].sort((x, y) => x.off - y.off);
    if (!items.length) {
      drawerList.innerHTML = `<li class="drawer-empty" style="display:block;border:0">
        nothing kept yet —<br>highlight a line, or press “bookmark”<br>to pin this page with a ribbon</li>`;
      return;
    }
    for (const item of items) {
      const li = document.createElement('li');
      if (item.kind === 'bm') {
        const pg = pageForOffset(item.off) + 1;
        li.innerHTML = `
          <span class="drawer-ico drawer-ico--rib">❧</span>
          <div class="drawer-body">
            <p class="drawer-snip">${esc(norm.slice(item.off, item.off + 80)).trim()}…</p>
            <p class="drawer-meta">page ${pg}</p>
          </div>`;
      } else {
        const a = item.a;
        const pg = pageForOffset(a.start) + 1;
        const ico = a.kind === 'highlight' ? `drawer-ico--${a.color === 'rose' ? 'rose' : a.color === 'blue' ? 'blue' : 'gold'}` : 'drawer-ico--gold';
        li.innerHTML = `
          <span class="drawer-ico ${ico}">${a.kind === 'underline' ? '✎' : a.kind === 'note' ? '❝' : '﹃'}</span>
          <div class="drawer-body">
            <p class="drawer-snip">${esc(norm.slice(a.start, Math.min(a.end, a.start + 90)))}</p>
            ${a.note ? `<p class="drawer-note">${esc(a.note)}</p>` : ''}
            <p class="drawer-meta">page ${pg}</p>
          </div>`;
      }
      const jump = document.createElement('button');
      jump.className = 'drawer-jump';
      jump.textContent = 'go';
      jump.addEventListener('click', () => {
        const target = pageForOffset(item.off);
        goTo(target, target > pageIndex ? 1 : -1);
        toggleDrawer(false);
      });
      const del = document.createElement('button');
      del.className = 'drawer-del';
      del.textContent = '✕';
      del.setAttribute('aria-label', 'Delete');
      del.addEventListener('click', () => {
        if (item.kind === 'bm') bookmarks = bookmarks.filter((b) => b.id !== item.id);
        else annotations = annotations.filter((a) => a.id !== item.a.id);
        store.set(item.kind === 'bm' ? LS.bm : LS.ann, item.kind === 'bm' ? bookmarks : annotations);
        renderPage(pageIndex);
        buildDrawer();
      });
      li.appendChild(jump);
      li.appendChild(del);
      drawerList.appendChild(li);
    }
  }

  function toggleDrawer(open) {
    drawer.classList.toggle('is-open', open ?? !drawer.classList.contains('is-open'));
  }
  drawerBtn.addEventListener('click', () => toggleDrawer());
  document.getElementById('drawerClose').addEventListener('click', () => toggleDrawer(false));

  /* ── turning pages ── */
  prevBtn.addEventListener('click', () => goTo(pageIndex - 1, -1));
  nextBtn.addEventListener('click', () => goTo(pageIndex + 1, 1));
  addEventListener('keydown', (e) => {
    if (!isInView(section)) return;
    if (e.key === 'ArrowRight') goTo(pageIndex + 1, 1);
    if (e.key === 'ArrowLeft') goTo(pageIndex - 1, -1);
  });
  function isInView(el) {
    const r = el.getBoundingClientRect();
    return r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4;
  }

  /* swipe to turn (not while selecting text) */
  let tX = 0, tY = 0, tT = 0;
  pageEl.addEventListener('touchstart', (e) => {
    tX = e.touches[0].clientX; tY = e.touches[0].clientY; tT = Date.now();
  }, { passive: true });
  pageEl.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tX;
    const dy = e.changedTouches[0].clientY - tY;
    if (Date.now() - tT < 700 && Math.abs(dx) > 64 && Math.abs(dx) > 1.8 * Math.abs(dy)) {
      goTo(dx < 0 ? pageIndex + 1 : pageIndex - 1, dx < 0 ? 1 : -1);
    }
  }, { passive: true });

  /* ── boot + repagination ── */
  paginate();
  const savedPos = store.get(LS.pos, 0);
  pageIndex = pageForOffset(Math.min(savedPos, totalChars - 1));
  renderPage(pageIndex);
  buildDrawer();

  let rszT;
  addEventListener('resize', () => {
    clearTimeout(rszT);
    rszT = setTimeout(() => {
      const pos = pages[pageIndex][0].s;
      paginate();
      pageIndex = pageForOffset(pos);
      renderPage(pageIndex);
      buildDrawer();
    }, 280);
  }, { passive: true });
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
