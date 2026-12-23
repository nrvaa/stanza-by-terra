/**
 * Mac app only (Tauri on macOS), together with styles/mac-glass.css:
 *  - the window has no title bar: the glass top bar is where you drag it, and
 *    double-clicking it zooms the window, as in any Mac app;
 *  - the window's glass follows Stanza's own light / dark theme rather than the
 *    system's (otherwise a dark Stanza would sit on light glass);
 *  - in full screen the traffic lights are gone, so the top bar takes their space back.
 */
import { IS_MAC_APP } from './platform';

export async function initMacApp() {
  if (!IS_MAC_APP) return;
  const root = document.documentElement;
  root.classList.add('mac-app'); // boot.js already did this before the first paint

  // Drag by the top bar; its buttons, fields and links keep working (Tauri skips them).
  for (const bar of document.querySelectorAll<HTMLElement>('.topbar')) bar.dataset.tauriDragRegion = 'deep';

  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  const win = getCurrentWindow();

  let theme: 'dark' | 'light' | null = null;
  const syncTheme = () => {
    const next = root.classList.contains('dark') ? 'dark' : 'light';
    if (next === theme) return;
    theme = next;
    void win.setTheme(next).catch(() => {});
  };
  syncTheme();
  new MutationObserver(syncTheme).observe(root, { attributes: true, attributeFilter: ['class'] });

  const syncFullscreen = async () => root.classList.toggle('mac-fullscreen', await win.isFullscreen().catch(() => false));
  void syncFullscreen();
  void win.onResized(() => void syncFullscreen());
}
