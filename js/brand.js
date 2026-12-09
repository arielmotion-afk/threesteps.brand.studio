// Shared behaviour for the new top-level pages (index, approach, motion).
// Lifted from the original homepage script (archive/home-original.html), unchanged in spirit.
(function () {
  // Card thumbnails hold their poster until hovered (desktop) or most in view (touch).
  (function () {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fitFrame = (f) => { const box = f.parentElement, w = box.clientWidth, h = box.clientHeight, k = Math.max(w / 1600, h / 1000); f.style.height = '1000px'; f.style.transform = 'translate(' + (w - 1600 * k) / 2 + 'px,' + (h - 1000 * k) / 2 + 'px) scale(' + k + ')'; };
    const thumbs = [...document.querySelectorAll('.case')].map((card) => {
      const v = card.querySelector('.case-media video'), f = card.querySelector('.exp-live'), orb = card.querySelector('.mini-orb'), riv = card.querySelector('canvas#squish'), lps = [...card.querySelectorAll('.case-media lottie-player')];
      if (!v && !f && !orb && !riv && !lps.length) return null;
      card.setAttribute('data-thumb', '');
      // Paint the poster behind the video, so a reload or a not-yet-decoded frame never shows a blank (white) box on phones.
      if (v && v.poster) { const bg = v.parentElement.style; bg.backgroundImage = 'url("' + v.poster + '")'; bg.backgroundSize = 'cover'; bg.backgroundPosition = getComputedStyle(v).objectPosition || 'center'; }
      let on = false, ready = false;
      const hold = (lp) => { if (lp.seek) { lp.seek(lp.dataset.still || '50%'); lp.pause(); } };
      lps.forEach((lp) => lp.addEventListener('ready', () => { if (!on) hold(lp); }));
      if (f) {
        addEventListener('resize', () => fitFrame(f));
        addEventListener('message', (e) => { if (e.source === f.contentWindow && e.data === 'aw-ready') { ready = true; if (on) f.classList.add('on'); } });
      }
      const set = (x) => {
        if (x === on) return; on = x; card.classList.toggle('is-playing', x);
        if (riv && riv._play) riv._play(x);
        lps.forEach((lp) => (x ? lp.play && lp.play() : hold(lp)));
        if (v) { if (x) { v.muted = true; v.play().catch(() => {}); } else v.pause(); }
        if (f) {
          if (x) { fitFrame(f); if (!f.src) f.src = f.dataset.src; else if (ready) f.classList.add('on'); }
          else f.classList.remove('on');
          if (f.contentWindow) f.contentWindow.postMessage({ nightshade: x ? 'wake' : 'sleep' }, '*');
        }
      };
      return { card, set };
    }).filter(Boolean);

    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      thumbs.forEach(({ card, set }) => {
        card.addEventListener('pointerenter', () => set(true));
        card.addEventListener('pointerleave', () => set(false));
        card.addEventListener('focusin', () => set(true));
        card.addEventListener('focusout', () => set(false));
      });
      return;
    }
    if (still) return;
    let queued = false;
    const pick = () => {
      queued = false;
      const W = innerWidth, H = innerHeight;
      let best = null, bestScore = 0;
      thumbs.forEach((t) => {
        const r = t.card.querySelector('.case-media').getBoundingClientRect();
        if (!r.width || !r.height) return;
        const seen = Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0)) / (r.width * r.height);
        if (seen < 0.6) return;
        const score = seen - Math.abs(r.top + r.height / 2 - H / 2) / H * 0.1;
        if (score > bestScore) { bestScore = score; best = t; }
      });
      thumbs.forEach((t) => t.set(t === best));
    };
    const queue = () => { if (!queued) { queued = true; setTimeout(pick, 120); } };
    addEventListener('scroll', queue, { capture: true, passive: true });
    addEventListener('resize', queue);
    queue();
  })();

  // Swipe rows: <div class="minis" data-prev="id" data-next="id">
  document.querySelectorAll('.minis[data-prev]').forEach((rail) => {
    const prev = document.getElementById(rail.dataset.prev), next = document.getElementById(rail.dataset.next);
    const step = () => { const c = rail.querySelector('.mini'); return c ? c.getBoundingClientRect().width + 24 : 300; };
    const update = () => { const max = rail.scrollWidth - rail.clientWidth - 2; prev.disabled = rail.scrollLeft <= 2; next.disabled = rail.scrollLeft >= max; rail.classList.toggle('at-end', rail.scrollLeft >= max); };
    prev.addEventListener('click', () => rail.scrollBy({ left: -step() }));
    next.addEventListener('click', () => rail.scrollBy({ left: step() }));
    rail.addEventListener('scroll', update, { passive: true }); addEventListener('resize', update); update();
  });

  // Nav: border once scrolled; light-on-dark while over the bubble header
  const nav = document.getElementById('nav'), hero = document.getElementById('bubHero');
  const onScroll = () => { nav.classList.toggle('is-scrolled', scrollY > 8); nav.classList.toggle('over', !!hero && scrollY < hero.offsetHeight - 64); };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // In-page links scroll without leaving #hash in the address
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1), el = id ? document.getElementById(id) : null;
    if (!el && id !== 'top') return;
    e.preventDefault();
    if (!el) scrollTo({ top: 0, behavior: 'smooth' }); else el.scrollIntoView({ behavior: 'smooth' });
  }));

  // Reveal on scroll
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }));
  document.querySelectorAll('.rv').forEach((el, i) => { el.style.transitionDelay = (i % 2) * 80 + 'ms'; io.observe(el); });
}());
