// Landing page scrolling: Lenis smooth scroll plus scroll-in reveals.
// The parallax, header shadow and progress bar are pure CSS (scroll-driven
// animations in apple.css), so they cost no script while scrolling.
// Nothing here runs with "reduce motion"; touch keeps the phone's own scrolling.
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

const root = document.documentElement;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ */
/* Lenis: eased wheel scrolling (stops its frame loop when idle)        */
/* ------------------------------------------------------------------ */
if (!reduced) {
  const lenis = new Lenis({
    autoRaf: true,
    lerp: 0.09,
    // In-page links (#download ...) glide there, clear of the sticky header.
    anchors: { offset: -64, duration: 1.2 },
    // Dialogs (About, donate) scroll on their own, never the page behind them.
    prevent: (node) => !!node.closest('dialog'),
  });
  (window as unknown as { lenis?: Lenis }).lenis = lenis;

  // Hold the page still while the intro plays.
  const syncIntro = () => (root.classList.contains('intro-on') ? lenis.stop() : lenis.start());
  syncIntro();
  new MutationObserver(syncIntro).observe(root, { attributes: true, attributeFilter: ['class'] });
}

/* ------------------------------------------------------------------ */
/* Reveals: sections rise in as they reach the screen, once each.       */
/* [selector, style, stagger in ms between siblings]                    */
/* ------------------------------------------------------------------ */
const REVEALS: [string, 'up' | 'zoom', number][] = [
  ['.shots-title, .shots-lead, .shots-tabs', 'up', 90],
  // Where the browser tilts the window in with the scroll itself (apple.css), that is enough.
  ...(CSS.supports('animation-timeline: view()') ? [] : ([['.shots-stage', 'zoom', 0]] as [string, 'zoom', number][])),
  ['.land-features .land-slug, #features-title', 'up', 90],
  ['.fstack', 'up', 0],
  ['.stat-cell', 'up', 90],
  ['.stats-note', 'up', 0],
  ['.get-frame', 'zoom', 0],
  ['.land-faq .land-slug, .faq-title', 'up', 90],
  ['.faq-item', 'up', 60],
  ['.land-footer > *', 'up', 50],
];

if (!reduced && 'IntersectionObserver' in window) {
  const pending = new Set<HTMLElement>();
  const reveal = (el: HTMLElement) => {
    if (!pending.delete(el)) return;
    io.unobserve(el);
    el.classList.add('is-in');
    // Once it has landed, drop the reveal styles so the element's own transitions are back.
    const delay = parseFloat(el.style.getPropertyValue('--rd')) || 0;
    setTimeout(() => {
      el.removeAttribute('data-reveal');
      el.classList.remove('is-in');
      el.style.removeProperty('--rd');
    }, delay + 1100);
    if (!pending.size) window.removeEventListener('scroll', onScroll);
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) reveal(e.target as HTMLElement);
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.12 },
  );
  // A jump (a link, the End key) can skip straight past an element, and the last lines
  // of the footer never get 6% above the bottom: catch both while scrolling.
  let frame = 0;
  function onScroll() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      for (const el of [...pending]) if (atEnd || el.getBoundingClientRect().top < window.innerHeight * 0.94) reveal(el);
    });
  }
  for (const [sel, kind, step] of REVEALS) {
    document.querySelectorAll<HTMLElement>(sel).forEach((el, i) => {
      el.dataset.reveal = kind;
      if (step) el.style.setProperty('--rd', `${Math.min(i, 8) * step}ms`);
      pending.add(el);
      io.observe(el);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  root.classList.add('reveal-on');
}
