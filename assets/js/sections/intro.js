/* intro.js — Section I
   Sequence: film 1 (the typing) plays once → crossfade → film 2 (the living
   garden) loops forever. Both films are muted + inline + autoplay, so the
   sequence begins the instant the page appears — no tap, no gate, no button. */

export function initIntro() {
  const v1 = document.getElementById('introV1');
  const v2 = document.getElementById('introV2');

  /* belt & braces — some browsers only honour these set as properties */
  v1.muted = true; v1.playsInline = true;
  v2.muted = true; v2.playsInline = true;

  let seqStarted = false;
  let gardenLive = false;

  function tryStart() {
    if (seqStarted || gardenLive || v1.ended) return;
    v1.play().then(() => {
      seqStarted = true;
      v1.classList.add('is-live');
    }).catch(() => { /* retried below */ });
  }

  function startGarden() {
    if (gardenLive) return;
    gardenLive = true;
    v2.classList.add('is-live');
    v2.play().catch(() => {});
    setTimeout(() => {
      v1.classList.remove('is-live');
      v1.pause();
    }, 950);
  }

  /* begin the moment the page appears — and keep nudging quietly until the
     browser lets it run (cold cache, slow network, background tab) */
  tryStart();
  v1.addEventListener('loadeddata', tryStart, { once: true });
  v1.addEventListener('canplay', tryStart, { once: true });
  if (v1.readyState >= 3) tryStart();

  let tries = 0;
  const retry = setInterval(() => {
    if (seqStarted || gardenLive || ++tries > 60) { clearInterval(retry); return; }
    if (v1.paused) tryStart();
  }, 250);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (gardenLive) v2.play().catch(() => {});
    else tryStart();
  });

  /* film 1 ends → the garden film takes over, forever */
  v1.addEventListener('ended', startGarden);
  if (v1.ended) startGarden();

  /* absolute last resort (e.g. iOS Low Power Mode blocks every autoplay):
     the very first touch anywhere wakes whichever film is due — nothing is
     ever shown on screen that asks for a click */
  const wake = () => {
    if (gardenLive) { if (v2.paused) v2.play().catch(() => {}); }
    else if (v1.paused) tryStart();
  };
  document.addEventListener('touchstart', wake, { passive: true });
  document.addEventListener('click', wake);

  /* the garden film must never run beneath film 1 */
  v2.addEventListener('play', () => { if (!gardenLive) v2.pause(); });

  /* battery kindness: pause the loop when the section is far away */
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.target.id !== 's1') continue;
        if (e.isIntersecting) {
          if (gardenLive) v2.play().catch(() => {});
          else if (v1.paused && !v1.ended) {
            if (seqStarted) v1.play().catch(() => {});
            else tryStart();
          }
        } else {
          v1.pause();
          v2.pause();
        }
      }
    },
    { threshold: 0.2 }
  );
  io.observe(document.getElementById('s1'));
}
