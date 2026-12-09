// Shared motion helpers for the qbiq site sketches.
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = x => 1 - Math.pow(1 - clamp(x), 3);
export const easeIO = x => (x = clamp(x), x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// time-based mode for recording: ?rec=1 makes window.seek(t) drive every animation
export const REC = new URLSearchParams(location.search).has('rec');
let clockT = 0; const t0 = performance.now();
export const now = () => REC ? clockT : (performance.now() - t0) / 1000;

const tickers = [];
export const onFrame = f => tickers.push(f);
const frame = () => { for (const f of tickers) f(now()); };
if (REC) window.seek = (t, scrollY) => { clockT = t; if (scrollY != null) scrollTo(0, scrollY); frame(); };
else { const loop = () => { frame(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }

// progress of a tall sticky section: 0 when its top hits the viewport top, 1 when its bottom hits the viewport bottom
export const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
// 0 when el enters from the bottom, 1 when its centre reaches the centre
export const enter = (el, span = .5) => { const r = el.getBoundingClientRect(); return clamp((innerHeight - r.top) / (innerHeight * span)); };

// reveal: add .in when an element comes into view; the CSS does the rest. Time of entry kept for counters.
export function reveals(sel = '[data-in]') {
  const els = [...document.querySelectorAll(sel)];
  onFrame(t => { for (const el of els) if (!el.classList.contains('in') && el.getBoundingClientRect().top < innerHeight * .88) { el.classList.add('in'); el._inT = t; } });
}

// count-up numbers: <b data-count="15360">0</b>
export function counters(sel = '[data-count]', dur = 1.6) {
  const els = [...document.querySelectorAll(sel)];
  const fmt = (v, d) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  onFrame(t => { for (const el of els) {
    const target = +el.dataset.count, d = +(el.dataset.dec || 0), delay = +(el.dataset.delay || 0);
    if (el._start == null && el.getBoundingClientRect().top < innerHeight * .9) el._start = t + delay;
    const k = el._start == null ? 0 : reduce ? 1 : ease((t - el._start) / (+(el.dataset.dur || dur)));
    const txt = fmt(target * k, d); if (el.textContent !== txt) el.textContent = txt;
  } });
}

// split a block into line-masked words that rise in one after another
export function splitWords(el, step = .06, delay = 0) {
  const words = el.innerHTML.split(/(<br>|\s+)/).filter(w => w && !/^\s+$/.test(w));
  el.innerHTML = words.map(w => w === '<br>' ? '<br>' : `<span class="w"><span>${w}</span></span>`).join(' ');
  [...el.querySelectorAll('.w > span')].forEach((s, i) => s.style.transitionDelay = (delay + i * step) + 's');
}
