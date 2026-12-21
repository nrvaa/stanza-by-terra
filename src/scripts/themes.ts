// Themes: a theme switcher and a theme maker, in the desktop app only.
//
// A theme is six colours (background, panels, text, accent, paper, ink) on a
// light or dark base; every other token (borders, muted text, soft accent,
// glass, the filled-button colour) is worked out from those six.
// The chosen theme's tokens are kept in localStorage so public/boot.js can
// put them on <html> before the first paint (no flash of the default look).
//
// "Light", "Dark" and "System" are the normal Stanza look: picking one of
// them (here, in the View menu or with the theme switch) drops any theme.
import { isDesktop } from './save-file';
import { applyI18n, t, type Key } from './i18n';
import { syncThemeSwitches, themeTransition } from './ui-effects';

export type Mode = 'light' | 'dark' | 'system';
type Colors = { bg: string; surface: string; text: string; accent: string; paper: string; ink: string };
type Theme = { id: string; name: string; base: 'light' | 'dark'; colors: Colors };
type State = { active: string | null; custom: Theme[] };

const STATE_KEY = 'tewrite:themes';
const VARS_KEY = 'tewrite:themeVars';
const SETTINGS_KEY = 'tewrite:settings';
const root = document.documentElement;

/* ------------------------------------------------------------------ */
/* Built-in looks                                                      */
/* ------------------------------------------------------------------ */
const STANZA_LIGHT: Colors = { bg: '#f5f5f7', surface: '#ffffff', text: '#1d1d1f', accent: '#b22c2c', paper: '#ffffff', ink: '#111111' };
const STANZA_DARK: Colors = { bg: '#0f0f11', surface: '#1c1c1e', text: '#f5f5f7', accent: '#f69494', paper: '#1e1e20', ink: '#e8e6e1' };

const MODES: { id: Mode; key: Key }[] = [
  { id: 'system', key: 'th.system' },
  { id: 'light', key: 'th.light' },
  { id: 'dark', key: 'th.dark' },
];

const PRESETS: Theme[] = [
  { id: 'sepia', name: 'Sepia', base: 'light', colors: { bg: '#ece3d3', surface: '#f7f0e3', text: '#3b2f22', accent: '#a0522d', paper: '#fbf6ec', ink: '#2b2118' } },
  { id: 'ocean', name: 'Ocean', base: 'light', colors: { bg: '#e6eef5', surface: '#ffffff', text: '#13283b', accent: '#1f6fb2', paper: '#ffffff', ink: '#102030' } },
  { id: 'lavender', name: 'Lavender', base: 'light', colors: { bg: '#efedf7', surface: '#ffffff', text: '#26213a', accent: '#6b4fd8', paper: '#ffffff', ink: '#16121f' } },
  { id: 'midnight', name: 'Midnight', base: 'dark', colors: { bg: '#0b1020', surface: '#141b2e', text: '#e3e8f4', accent: '#7aa2ff', paper: '#172036', ink: '#e6e9f2' } },
  { id: 'forest', name: 'Forest', base: 'dark', colors: { bg: '#0e1611', surface: '#16211a', text: '#e2ece4', accent: '#5fbf86', paper: '#19251e', ink: '#e4ede6' } },
  { id: 'ember', name: 'Ember', base: 'dark', colors: { bg: '#17100e', surface: '#221916', text: '#f3e6e0', accent: '#ff7a59', paper: '#281e1a', ink: '#f1e4de' } },
  { id: 'mono', name: 'Mono', base: 'dark', colors: { bg: '#000000', surface: '#111111', text: '#f2f2f2', accent: '#ffb020', paper: '#0b0b0b', ink: '#f2f2f2' } },
];

const COLOR_FIELDS: { k: keyof Colors; key: Key }[] = [
  { k: 'bg', key: 'th.cBg' },
  { k: 'surface', key: 'th.cSurface' },
  { k: 'text', key: 'th.cText' },
  { k: 'accent', key: 'th.cAccent' },
  { k: 'paper', key: 'th.cPaper' },
  { k: 'ink', key: 'th.cInk' },
];

/* ------------------------------------------------------------------ */
/* Colour helpers                                                      */
/* ------------------------------------------------------------------ */
const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** `w` of colour a over colour b. */
const mix = (a: string, b: string, w: number) => {
  const x = rgb(a);
  const y = rgb(b);
  return toHex(x.map((v, i) => v * w + y[i] * (1 - w)));
};
const alpha = (hex: string, a: number) => `rgb(${rgb(hex).join(' ')} / ${a})`;
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/** Every token a theme sets on <html>. */
const VAR_NAMES = [
  '--bg', '--surface', '--surface-2', '--border', '--text', '--muted', '--accent', '--accent-soft', '--accent-fill',
  '--section', '--paper', '--ink', '--glass-bg', '--glass-strong', '--glass-edge',
];

function tokens(theme: Theme): Record<string, string> {
  const { bg, surface, text, accent, paper, ink } = theme.colors;
  const dark = theme.base === 'dark';
  // Filled buttons carry white text: darken the accent until it reads.
  let fill = accent;
  for (let i = 0; i < 12 && contrast(fill, '#ffffff') < 4.5; i++) fill = mix(fill, '#000000', 0.88);
  return {
    '--bg': bg,
    '--surface': surface,
    '--surface-2': mix(text, surface, dark ? 0.07 : 0.04),
    '--border': alpha(text, dark ? 0.13 : 0.11),
    '--text': text,
    '--muted': mix(text, bg, 0.58),
    '--accent': accent,
    '--accent-soft': mix(accent, surface, dark ? 0.2 : 0.12),
    '--accent-fill': fill,
    '--section': accent,
    '--paper': paper,
    '--ink': ink,
    '--glass-bg': alpha(surface, 0.64),
    '--glass-strong': alpha(surface, 0.82),
    '--glass-edge': alpha(text, 0.09),
  };
}

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */
const readJson = <T>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) || 'null') as T) ?? fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (key: string, v: unknown) => {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage blocked */
  }
};
const validTheme = (x: Theme) =>
  x && typeof x.id === 'string' && typeof x.name === 'string' && (x.base === 'light' || x.base === 'dark') &&
  COLOR_FIELDS.every((f) => HEX.test(x.colors?.[f.k] ?? ''));

let state: State = (() => {
  const s = readJson<Partial<State>>(STATE_KEY, {});
  return { active: typeof s.active === 'string' ? s.active : null, custom: Array.isArray(s.custom) ? s.custom.filter(validTheme) : [] };
})();
const saveState = () => writeJson(STATE_KEY, state);
const findTheme = (id: string | null) => (id ? [...PRESETS, ...state.custom].find((x) => x.id === id) ?? null : null);
const currentMode = (): Mode => {
  const m = readJson<{ theme?: string }>(SETTINGS_KEY, {}).theme;
  return m === 'light' || m === 'dark' ? m : 'system';
};

/** How the page switches light / dark / system. The screenplay editor keeps its
 *  settings in memory and registers its own; elsewhere this default is enough. */
let setMode = (m: Mode) => {
  try {
    const s = readJson<Record<string, unknown>>(SETTINGS_KEY, {});
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...s, theme: m }));
  } catch {
    /* ignore */
  }
  root.classList.toggle('dark', m === 'dark' || (m === 'system' && matchMedia('(prefers-color-scheme: dark)').matches));
  syncThemeSwitches();
};
export function registerThemeMode(fn: (m: Mode) => void) {
  setMode = fn;
}

function paint(vars: Record<string, string> | null) {
  for (const n of VAR_NAMES) root.style.removeProperty(n);
  if (vars) for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
}

/** Put a theme on (and keep it for the next launch). */
function useTheme(theme: Theme) {
  paint(tokens(theme));
  setMode(theme.base);
  root.classList.toggle('dark', theme.base === 'dark');
  state.active = theme.id;
  saveState();
  writeJson(VARS_KEY, { dark: theme.base === 'dark', vars: tokens(theme) });
}

/** Back to the normal Stanza look. Called by every light / dark / system control. */
export function clearTheme() {
  if (!state.active && !root.style.getPropertyValue('--bg')) return;
  paint(null);
  state.active = null;
  saveState();
  writeJson(VARS_KEY, null);
}

/** Show what is saved again (after a preview in the maker). */
function restoreSaved() {
  const theme = findTheme(state.active);
  if (theme) {
    paint(tokens(theme));
    root.classList.toggle('dark', theme.base === 'dark');
  } else {
    paint(null);
    setMode(currentMode());
  }
}

/* ------------------------------------------------------------------ */
/* Dialog                                                              */
/* ------------------------------------------------------------------ */
const dlg = document.getElementById('dlg-themes') as HTMLDialogElement | null;
const el = <T extends HTMLElement = HTMLElement>(sel: string) => dlg!.querySelector<T>(sel)!;
const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PENCIL = svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>');

/** A tiny window: header bar, sidebar, a page with a few lines of script. */
function preview(c: Colors, extraClass = '') {
  const p = document.createElement('span');
  p.className = `th-prev ${extraClass}`.trim();
  p.setAttribute('aria-hidden', 'true');
  for (const [k, v] of Object.entries(c)) p.style.setProperty(`--p-${k}`, v);
  p.innerHTML =
    '<i class="tp-bar"><i class="tp-dot"></i></i><i class="tp-side"><i></i><i></i></i>' +
    '<i class="tp-paper"><i class="tp-l tp-head"></i><i class="tp-l"></i><i class="tp-l tp-short"></i><i class="tp-l tp-mid"></i></i>';
  return p;
}

function card(opts: { id: string; name: string; colors: Colors; pressed: boolean; system?: boolean; editable?: 'edit' | 'copy' }) {
  const wrap = document.createElement('div');
  wrap.className = 'th-card';
  wrap.setAttribute('role', 'listitem');
  const pick = document.createElement('button');
  pick.type = 'button';
  pick.className = 'th-pick';
  pick.dataset.pick = opts.id;
  pick.setAttribute('aria-pressed', String(opts.pressed));
  pick.append(preview(opts.colors));
  if (opts.system) pick.append(preview(STANZA_DARK, 'th-half'));
  const name = document.createElement('span');
  name.className = 'th-name';
  name.textContent = opts.name;
  pick.append(name);
  wrap.append(pick);
  if (opts.editable) {
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'th-edit';
    edit.dataset.edit = opts.id;
    const label = t(opts.editable === 'edit' ? 'th.edit' : 'th.customize');
    edit.setAttribute('aria-label', `${label}: ${opts.name}`);
    edit.title = label;
    edit.innerHTML = PENCIL;
    wrap.append(edit);
  }
  return wrap;
}

function renderGallery() {
  const active = state.active;
  const mode = currentMode();
  const builtIn = el('#th-builtin');
  builtIn.replaceChildren(
    ...MODES.map((m) =>
      card({ id: m.id, name: t(m.key), colors: m.id === 'dark' ? STANZA_DARK : STANZA_LIGHT, pressed: !active && mode === m.id, system: m.id === 'system' }),
    ),
    ...PRESETS.map((p) => card({ id: p.id, name: p.name, colors: p.colors, pressed: active === p.id, editable: 'copy' })),
  );
  const mine = el('#th-custom');
  const add = document.createElement('div');
  add.className = 'th-card';
  add.setAttribute('role', 'listitem');
  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'th-pick th-add';
  addBtn.dataset.new = '';
  addBtn.innerHTML = `<span class="th-add-ico">${svg('<path d="M12 5v14M5 12h14"/>')}</span>`;
  const addName = document.createElement('span');
  addName.className = 'th-name';
  addName.textContent = t('th.new');
  addBtn.append(addName);
  add.append(addBtn);
  mine.replaceChildren(...state.custom.map((c) => card({ id: c.id, name: c.name, colors: c.colors, pressed: active === c.id, editable: 'edit' })), add);
}

/* ---------------------------- maker ---------------------------- */
let draft: Theme | null = null;
let editingId: string | null = null;
let saved = false;

function showView(maker: boolean) {
  el('.th-gallery').hidden = maker;
  el('.th-maker').hidden = !maker;
  el('#th-heading').textContent = t(maker ? 'th.makerTitle' : 'th.title');
}

function openMaker(from: Theme | null, editId: string | null) {
  const dark = root.classList.contains('dark');
  const base = from ?? { id: '', name: '', base: dark ? 'dark' : 'light', colors: { ...(dark ? STANZA_DARK : STANZA_LIGHT) } };
  // Start from what is on screen when there is no theme to copy.
  const activeTheme = findTheme(state.active);
  draft = {
    id: editId ?? '',
    name: editId ? base.name : from ? `${base.name} ${t('th.copySuffix')}` : '',
    base: (from ?? activeTheme ?? base).base,
    colors: { ...(from ?? activeTheme ?? base).colors },
  };
  editingId = editId;
  saved = false;
  el<HTMLInputElement>('#th-name').value = draft.name;
  el('#th-delete').hidden = !editId;
  el('#th-delete').dataset.armed = '';
  el('#th-delete').textContent = t('th.delete');
  syncMaker();
  showView(true);
  el<HTMLInputElement>('#th-name').focus();
}

function syncMaker() {
  if (!draft) return;
  for (const b of dlg!.querySelectorAll<HTMLButtonElement>('[data-base]')) b.setAttribute('aria-pressed', String(b.dataset.base === draft.base));
  for (const f of COLOR_FIELDS) {
    el<HTMLInputElement>(`#th-c-${f.k}`).value = draft.colors[f.k];
    el(`#th-hex-${f.k}`).textContent = draft.colors[f.k].toUpperCase();
  }
  const low = contrast(draft.colors.text, draft.colors.bg) < 4.5 || contrast(draft.colors.text, draft.colors.surface) < 4.5 || contrast(draft.colors.ink, draft.colors.paper) < 4.5;
  el('#th-warn').hidden = !low;
  el('#th-big').replaceChildren(preview(draft.colors, 'th-prev-lg'));
  // Live: the whole app shows the theme while it is being made.
  paint(tokens(draft));
  root.classList.toggle('dark', draft.base === 'dark');
}

function closeMaker() {
  if (!saved) restoreSaved();
  draft = null;
  editingId = null;
  renderGallery();
  showView(false);
}

function saveDraft() {
  if (!draft) return;
  const name = el<HTMLInputElement>('#th-name').value.trim().slice(0, 40) || t('th.untitled');
  const theme: Theme = { id: editingId ?? `c${Date.now().toString(36)}`, name, base: draft.base, colors: { ...draft.colors } };
  const i = state.custom.findIndex((c) => c.id === theme.id);
  if (i >= 0) state.custom[i] = theme;
  else state.custom.push(theme);
  saved = true;
  useTheme(theme);
  closeMaker();
}

function deleteDraft(btn: HTMLElement) {
  if (!editingId) return;
  // Two steps instead of a confirm() box: the button asks once.
  if (!btn.dataset.armed) {
    btn.dataset.armed = '1';
    btn.textContent = t('th.deleteSure');
    return;
  }
  const wasActive = state.active === editingId;
  state.custom = state.custom.filter((c) => c.id !== editingId);
  saveState();
  if (wasActive) {
    clearTheme();
    setMode(currentMode());
  }
  saved = true;
  closeMaker();
}

function pick(id: string, source: Element) {
  const mode = MODES.find((m) => m.id === id);
  themeTransition(() => {
    if (mode) {
      clearTheme();
      setMode(mode.id);
    } else {
      const theme = findTheme(id);
      if (theme) useTheme(theme);
    }
    renderGallery();
  }, source);
}

export function openThemes() {
  if (!dlg || !isDesktop()) return;
  renderGallery();
  showView(false);
  applyI18n(dlg);
  dlg.showModal();
}

if (dlg) {
  dlg.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLElement>('button');
    if (!btn) return;
    if (btn.dataset.pick) pick(btn.dataset.pick, btn);
    else if (btn.dataset.new !== undefined) openMaker(null, null);
    else if (btn.dataset.edit) {
      const theme = findTheme(btn.dataset.edit);
      if (theme) openMaker(theme, state.custom.some((c) => c.id === theme.id) ? theme.id : null);
    } else if (btn.dataset.base && draft) {
      draft.base = btn.dataset.base as Theme['base'];
      syncMaker();
    } else if (btn.id === 'th-save') saveDraft();
    else if (btn.id === 'th-cancel') closeMaker();
    else if (btn.id === 'th-delete') deleteDraft(btn);
    else if (btn.id === 'th-close') dlg.close();
  });
  for (const f of COLOR_FIELDS) {
    el<HTMLInputElement>(`#th-c-${f.k}`).addEventListener('input', (e) => {
      if (!draft) return;
      draft.colors[f.k] = (e.target as HTMLInputElement).value;
      syncMaker();
    });
  }
  el<HTMLInputElement>('#th-name').addEventListener('input', (e) => {
    if (draft) draft.name = (e.target as HTMLInputElement).value;
  });
  // Esc in the maker goes back to the gallery instead of closing everything.
  dlg.addEventListener('cancel', (e) => {
    if (!draft) return;
    e.preventDefault();
    closeMaker();
  });
  dlg.addEventListener('close', () => {
    if (draft) closeMaker();
  });
}

/* ------------------------------------------------------------------ */
/* Desktop only: show the entry points; keep the theme in step         */
/* ------------------------------------------------------------------ */
if (isDesktop()) {
  for (const n of document.querySelectorAll<HTMLElement>('[data-desktop-only]')) n.hidden = false;
  // Text that says "in this browser" has a desktop wording ("on this PC").
  for (const n of document.querySelectorAll<HTMLElement>('[data-i18n-desktop]')) {
    const key = n.dataset.i18nDesktop as Key;
    if (n.dataset.i18nHtml !== undefined) {
      n.dataset.i18nHtml = key;
      n.innerHTML = t(key);
    } else {
      n.dataset.i18n = key;
      n.textContent = t(key);
    }
  }
  for (const b of document.querySelectorAll<HTMLElement>('[data-open-themes]')) b.addEventListener('click', openThemes);
  // boot.js painted the saved theme already; drop it if the theme it names is gone.
  if (state.active && !findTheme(state.active)) clearTheme();
} else if (root.style.getPropertyValue('--bg')) {
  paint(null);
}
