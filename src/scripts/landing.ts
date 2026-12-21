import { applyI18n, getLang, sampleScript, setLang, t, type Lang } from './i18n';
import { createProject, editorUrl, listProjects, migrateLegacy } from './projects';
import { initThemeSwitches, showLoader, hideLoader, syncThemeSwitches, themeTransition } from './ui-effects';
import { emptyTitlePage } from './types';

const SETTINGS_KEY = 'tewrite:settings';
const readSettings = (): Record<string, unknown> => {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  } catch {
    return {};
  }
};
const writeSettings = (patch: Record<string, unknown>) => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...readSettings(), ...patch }));
  } catch {
    /* ignore */
  }
};
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

setLang((readSettings().lang as Lang) || 'en');
let projectCount = 0;

function translate() {
  applyI18n();
  document.title = t('land.pageTitle');
  // Returning writers go straight to their projects.
  if (projectCount) $('#cta-main span').textContent = projectCount === 1 ? t('land.continue1') : t('land.continue', { n: projectCount });
  document.documentElement.classList.remove('i18n-pending');
}

const langSelect = $<HTMLSelectElement>('#lang-select');
langSelect.value = getLang();
langSelect.addEventListener('change', () => {
  setLang(langSelect.value as Lang);
  writeSettings({ lang: getLang() });
  translate();
});

initThemeSwitches((dark, source) =>
  themeTransition(() => {
    document.documentElement.classList.toggle('dark', dark);
    writeSettings({ theme: dark ? 'dark' : 'light' });
    syncThemeSwitches();
  }, source),
);

$('#cta-sample').addEventListener('click', async () => {
  showLoader();
  try {
    const id = await createProject({
      version: 2,
      titlePage: { ...emptyTitlePage(), title: t('sample.title'), credit: t('tp.credit'), author: t('sample.author') },
      blocks: sampleScript(getLang()),
    });
    location.href = editorUrl(id);
  } catch {
    const el = $('#toast');
    hideLoader();
    el.textContent = t('proj.storageError');
    el.hidden = false;
  }
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Hero app icon: a gentle tilt toward the pointer (see .hero-art in apple.css). */
function playLogoCard() {
  // The hero icon leans a few degrees toward the pointer and its shine follows it.
  // Only on devices with a mouse, never with reduced motion; nothing runs while idle.
  const art = document.getElementById('logo-card');
  const area = art?.closest<HTMLElement>('.land-hero');
  if (!art || !area || reduced || !window.matchMedia('(hover: hover)').matches) return;
  let frame = 0;
  let x = 0;
  let y = 0;
  const apply = () => {
    frame = 0;
    art.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
    art.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`);
    art.style.setProperty('--sx', `${(50 + x * 40).toFixed(1)}%`);
    art.style.setProperty('--sy', `${(30 + y * 40).toFixed(1)}%`);
  };
  area.addEventListener('pointermove', (e) => {
    const r = art.getBoundingClientRect();
    x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 1.2)));
    y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 1.2)));
    if (!frame) frame = requestAnimationFrame(apply);
  });
  area.addEventListener('pointerleave', () => {
    x = 0;
    y = 0;
    if (!frame) frame = requestAnimationFrame(apply);
  });
}

/* Intro: morphing lines, then the logo; shown once per visit. 0.3s + 2 × 1.9s lines + 0.2s, then ~1.9s for the logo. */
const INTRO_MS = 6200;
const root = document.documentElement;
function endIntro() {
  if (!root.classList.contains('intro-on') || root.classList.contains('intro-out')) return;
  try {
    sessionStorage.setItem('tewrite:intro', '1');
  } catch {
    /* ignore */
  }
  root.classList.add('intro-out');
  setTimeout(() => {
    root.classList.remove('intro-on', 'intro-out');
    $('#intro').remove();
    playLogoCard();
  }, 700);
}
if (root.classList.contains('intro-on')) {
  const timer = setTimeout(endIntro, INTRO_MS);
  const skip = () => {
    clearTimeout(timer);
    endIntro();
  };
  $('#intro').addEventListener('click', skip);
  window.addEventListener('keydown', skip, { once: true });
  window.addEventListener('wheel', skip, { once: true, passive: true });
} else {
  $('#intro').remove();
  playLogoCard();
}

/* ------------------------------------------------------------------ */
/* Feature card stack: the active card swings out to the side and lands */
/* on top; the others rest behind it, slightly fanned.                  */
/* ------------------------------------------------------------------ */
const stack = $('#fstack');
const stackCards = Array.from(stack.querySelectorAll<HTMLElement>('.fcard'));
const stackTexts = Array.from(stack.querySelectorAll<HTMLElement>('.fstack-item'));
const prevBtn = $<HTMLButtonElement>('#fs-prev');
const nextBtn = $<HTMLButtonElement>('#fs-next');
const ROTATIONS = [4, -2, -9, 7];
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
let active = 0;
let direction = 1;
let textToken = 0;

type Pose = { x: number; y: number; z: number; s: number; r: number; o: number };
const css = (p: Pose) => ({
  transform: `translate3d(${p.x}px, ${p.y}px, ${p.z}px) scale(${p.s}) rotateZ(${p.r}deg)`,
  opacity: String(p.o),
});
const restPose = (i: number): Pose => {
  const off = i - active;
  const a = Math.abs(off);
  return { x: off * 15, y: a * 6, z: -150 * a, s: 0.85 - a * 0.04, r: ROTATIONS[i % 4], o: 0.55 };
};
const ACTIVE_POSE: Pose = { x: 0, y: 0, z: 250, s: 1, r: 0, o: 1 };
const lastPose = new Map<HTMLElement, Pose>();

function layoutStack(animate: boolean) {
  stackCards.forEach((card, i) => {
    const off = i - active;
    const isActive = off === 0;
    const to = isActive ? ACTIVE_POSE : restPose(i);
    card.style.zIndex = String(isActive ? 100 : 10 - Math.abs(off));
    card.setAttribute('aria-hidden', String(!isActive));
    const from = lastPose.get(card) ?? to;
    lastPose.set(card, to);
    card.getAnimations().forEach((a) => a.cancel());
    Object.assign(card.style, css(to));
    if (!animate || reduced) return;
    if (isActive) {
      // Swing out to the side, then land on top of the pile.
      const swing: Pose = { x: direction === 1 ? -200 : 200, y: 0, z: 150, s: 1.05, r: -5, o: 1 };
      card.animate([css(from), css(swing), css(to)], { duration: 750, easing: EASE });
    } else {
      card.animate([css(from), css(to)], { duration: 750, easing: EASE });
    }
  });

  // Text: old one fades up and out, the new one rises in. A newer change
  // cancels a fade still running, so the text always matches the top card.
  const token = ++textToken;
  stackTexts.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
  const current = stackTexts.find((el) => !el.hidden);
  const swap = () => {
    if (token !== textToken) return;
    const show = stackTexts[active];
    stackTexts.forEach((el) => (el.hidden = el !== show));
    if (animate && !reduced) show.animate([{ opacity: 0, transform: 'translateY(25px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' });
  };
  if (animate && !reduced && current && current !== stackTexts[active]) {
    current.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-25px)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' }).onfinish = swap;
  } else swap();

  $('#fs-index').textContent = String(active + 1);
  prevBtn.disabled = active === 0;
  nextBtn.disabled = active === stackCards.length - 1;
}

function goTo(i: number) {
  const n = stackCards.length;
  const next = ((i % n) + n) % n;
  if (next === active) return;
  direction = next > active ? 1 : -1;
  active = next;
  layoutStack(true);
}
prevBtn.addEventListener('click', () => active > 0 && goTo(active - 1));
nextBtn.addEventListener('click', () => active < stackCards.length - 1 && goTo(active + 1));
stack.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' && active < stackCards.length - 1) goTo(active + 1);
  else if (e.key === 'ArrowLeft' && active > 0) goTo(active - 1);
  else return;
  e.preventDefault();
});
// Click a card in the pile to bring it forward; swipe on touch screens.
stackCards.forEach((card, i) => card.addEventListener('click', () => goTo(i)));
let touchX: number | null = null;
stack.addEventListener('touchstart', (e) => (touchX = e.touches[0].clientX), { passive: true });
stack.addEventListener('touchend', (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (dx < -40 && active < stackCards.length - 1) goTo(active + 1);
  else if (dx > 40 && active > 0) goTo(active - 1);
});

// Auto-play while the stack is on screen, paused on hover / focus.
let paused = false;
let visible = false;
stack.addEventListener('pointerenter', () => (paused = true));
stack.addEventListener('pointerleave', () => (paused = false));
stack.addEventListener('focusin', () => (paused = true));
stack.addEventListener('focusout', () => (paused = false));
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.4 }).observe(stack);
}
if (!reduced) setInterval(() => !paused && visible && !document.hidden && goTo(active + 1), 4500);

layoutStack(false);

translate();
(async () => {
  try {
    await migrateLegacy();
    projectCount = (await listProjects()).length;
  } catch {
    projectCount = 0;
  }
  translate();
})();

/* "Copy" buttons (the build command in the Get Stanza card) */
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy ?? '');
      const label = btn.textContent;
      btn.textContent = t('get.copied');
      setTimeout(() => (btn.textContent = label), 1600);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  });
}

/* ------------------------------------------------------------------ */
/* Specs strip: the numbers count up from 0 the first time it is seen.   */
/* Get Stanza card: the light around its edge only runs while on screen. */
/* ------------------------------------------------------------------ */
const statNums = [...document.querySelectorAll<HTMLElement>('.stat-cell b')];
if (statNums.length && !reduced && 'IntersectionObserver' in window) {
  const parts = statNums.map((el) => {
    const m = (el.textContent ?? '').match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
    if (!m) return null;
    const decimals = m[2].split('.')[1]?.length ?? 0;
    return { el, pre: m[1], value: Number(m[2]), post: m[3], decimals };
  });
  const show = (p: NonNullable<(typeof parts)[number]>, v: number) => (p.el.textContent = p.pre + v.toFixed(p.decimals) + p.post);
  for (const p of parts) if (p) show(p, 0);
  const strip = document.querySelector('.stats');
  if (strip) {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const start = performance.now();
        const DURATION = 1400;
        const tick = (now: number) => {
          const k = Math.min(1, (now - start) / DURATION);
          const eased = 1 - Math.pow(1 - k, 4); // fast start, soft landing
          for (const p of parts) if (p) show(p, p.value * eased);
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(strip);
  }
}

const getFrame = document.querySelector('.get-frame');
if (getFrame && 'IntersectionObserver' in window) {
  new IntersectionObserver((entries) => {
    for (const e of entries) getFrame.classList.toggle('is-live', e.isIntersecting);
  }).observe(getFrame);
}

/* ------------------------------------------------------------------ */
/* Screenshots: two tabs. While on screen they take turns on their own; */
/* the next one comes up when the active tab's bar has filled (CSS, so  */
/* it pauses off screen and under the pointer). A click ends the turns. */
/* ------------------------------------------------------------------ */
const shots = document.getElementById('shots');
if (shots) {
  const tabs = [...shots.querySelectorAll<HTMLButtonElement>('.shots-tab')];
  const panels = [...shots.querySelectorAll<HTMLElement>('.shot')];
  let cur = 0;
  const show = (i: number, focus = false) => {
    cur = (i + tabs.length) % tabs.length;
    tabs.forEach((tab, k) => {
      const on = k === cur;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p, k) => {
      p.classList.toggle('is-on', k === cur);
      p.inert = k !== cur;
    });
    if (focus) tabs[cur].focus();
  };
  const stopAuto = () => shots.classList.remove('is-auto');
  tabs.forEach((tab, k) =>
    tab.addEventListener('click', () => {
      stopAuto();
      show(k);
    }),
  );
  shots.querySelector('.shots-tabs')?.addEventListener('keydown', (e) => {
    const key = (e as KeyboardEvent).key;
    const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    stopAuto();
    show(cur + step, true);
  });
  shots.addEventListener('animationend', (e) => {
    if ((e as AnimationEvent).animationName === 'shot-progress') show(cur + 1);
  });
  if (!reduced) shots.classList.add('is-auto');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      for (const e of entries) shots.classList.toggle('is-live', e.isIntersecting);
    }, { threshold: 0.35 }).observe(shots);
  }
}
