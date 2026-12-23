/**
 * Mac vs. Windows keyboard conventions.
 *
 * The labels in the source are written the Windows way ("Ctrl+Shift+S",
 * "Alt+T"), and the static HTML is the same for every platform, so on a Mac
 * they are rewritten at runtime to the Mac way ("⇧⌘S", "⌥T"). The key handlers
 * use `isMod` so that on a Mac the shortcuts use ⌘, leaving Control to the
 * system's own text-editing keys (⌃A, ⌃E, ⌃K, ⌃H…).
 *
 * Where the Mac has its own standard shortcut, Stanza follows it on the Mac:
 *   Redo            Ctrl+Y       →  ⇧⌘Z  (⌘Y also still works)
 *   Find & replace  Ctrl+H       →  ⌥⌘F  (⌘H stays "Hide Stanza")
 *   Find next/prev  F3/Shift+F3  →  ⌘G / ⇧⌘G
 */

// Browser only: Node (the static build) has a `navigator` too, and on a Mac it says "MacIntel".
const nav = typeof window === 'undefined' || typeof navigator === 'undefined' ? null : navigator;
const platformName =
  (nav as (Navigator & { userAgentData?: { platform?: string } }) | null)?.userAgentData?.platform || nav?.platform || nav?.userAgent || '';

/** A Mac (or an iPad with a keyboard, which uses the same ⌘ shortcuts). */
export const IS_MAC = /Mac|iPhone|iPad|iPod/i.test(platformName);

/** The desktop app (Tauri) running on a Mac. */
export const IS_MAC_APP = IS_MAC && typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** The "command" modifier: ⌘ on a Mac, Ctrl elsewhere. */
export const isMod = (e: KeyboardEvent | MouseEvent) => (IS_MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey || e.metaKey);

/** Open find & replace: ⌥⌘F on a Mac, Ctrl+H elsewhere. */
export const isReplaceKey = (e: KeyboardEvent) =>
  IS_MAC
    ? isMod(e) && e.altKey && !e.shiftKey && e.code === 'KeyF'
    : isMod(e) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'h';

/**
 * Find next / previous: F3 / Shift+F3 everywhere, and also ⌘G / ⇧⌘G on a Mac.
 * Returns 1 (next), -1 (previous) or 0 (not this shortcut).
 */
export function findStep(e: KeyboardEvent): -1 | 0 | 1 {
  if (e.key === 'F3' && !e.ctrlKey && !e.metaKey && !e.altKey) return e.shiftKey ? -1 : 1;
  if (IS_MAC && isMod(e) && !e.altKey && e.code === 'KeyG') return e.shiftKey ? -1 : 1;
  return 0;
}

const KEY_GLYPH: Record<string, string> = { Enter: '↩', Tab: '⇥', Esc: '⎋' };

/** One Windows-style combo ("Ctrl+Shift+S") as the Mac shows it ("⇧⌘S"). */
function macCombo(mods: string, key: string): string {
  let cmd = mods.includes('Ctrl+');
  let alt = mods.includes('Alt+');
  let shift = mods.includes('Shift+');
  // Mac standards where they differ from Windows.
  if (cmd && !alt && !shift && key === 'Y') [shift, key] = [true, 'Z'];
  else if (cmd && !alt && !shift && key === 'H') [alt, key] = [true, 'F'];
  else if (!cmd && !alt && key === 'F3') [cmd, key] = [true, 'G'];
  // Apple's order: ⌃ ⌥ ⇧ ⌘, then the key, with no "+" between them.
  return (alt ? '⌥' : '') + (shift ? '⇧' : '') + (cmd ? '⌘' : '') + (KEY_GLYPH[key] ?? key.toUpperCase());
}

// "Ctrl+Shift+S", "Alt+↑", "Ctrl+\", "Shift+F3", or a lone "F3".
const COMBO = /\b((?:(?:Ctrl|Alt|Shift)\+)+)(Enter|Tab|Esc|F\d{1,2}|[A-Za-z0-9](?![A-Za-z0-9])|[↑↓←→\\/=\-[\]])|\bF3\b/g;

/** Rewrite every shortcut in a label or sentence for this platform (no change outside a Mac). */
export function keys(s: string): string {
  if (!IS_MAC || !s) return s;
  return s.replace(COMBO, (m, mods: string | undefined, key: string | undefined) => (mods && key ? macCombo(mods, key) : macCombo('', m)));
}

/** On a Mac, rewrite the shortcuts written into the static page: <kbd> labels and tooltips. */
export function localizeShortcuts(root: ParentNode = document) {
  if (!IS_MAC) return;
  for (const el of root.querySelectorAll<HTMLElement>('kbd')) {
    const s = el.textContent ?? '';
    const k = keys(s);
    if (k !== s) el.textContent = k;
  }
  for (const el of root.querySelectorAll<HTMLElement>('[title]')) el.title = keys(el.title);
  for (const el of root.querySelectorAll<HTMLElement>('[data-tip]')) el.dataset.tip = keys(el.dataset.tip ?? '');
}
