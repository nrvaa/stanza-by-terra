// Runs in <head> before the first paint (loaded by components/HeadBoot.astro).
// A file of its own rather than an inline script, so the Content Security Policy
// ('self') allows it without a hash that would change with every edit.
(function () {
  // Desktop app (Tauri): the marketing page isn't needed, go straight to the projects.
  if ('__TAURI_INTERNALS__' in window && location.pathname === '/') location.replace('/projects');
  // Which download the landing page offers: Windows or Mac visitors see their own button, others see neither.
  // (iPads say "Macintosh" too; they have touch, a Mac does not.)
  var ua = navigator.userAgent;
  document.documentElement.dataset.os = /Windows/.test(ua) ? 'win' : /Macintosh/.test(ua) && !(navigator.maxTouchPoints > 1) ? 'mac' : 'other';
  // Mac app: the window is Liquid Glass behind a transparent page (styles/mac-glass.css, scripts/mac-app.ts).
  if ('__TAURI_INTERNALS__' in window && /Mac/.test(navigator.platform || navigator.userAgent))
    document.documentElement.classList.add('mac-app');
  // Apply theme, paper colour and language before paint to avoid a flash.
  try {
    var s = JSON.parse(localStorage.getItem('tewrite:settings') || '{}');
    var t = s.theme || 'system';
    if (t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches))
      document.documentElement.classList.add('dark');
    if (s.paperColor === 'light' || s.paperColor === 'dark') document.documentElement.dataset.paper = s.paperColor;
    // Desktop app: a theme from the Themes dialog (its colours, worked out by scripts/themes.ts).
    if ('__TAURI_INTERNALS__' in window) {
      var tv = JSON.parse(localStorage.getItem('tewrite:themeVars') || 'null');
      if (tv && tv.vars) {
        document.documentElement.classList.toggle('dark', !!tv.dark);
        for (var k in tv.vars) if (/^--[a-z0-9-]+$/.test(k)) document.documentElement.style.setProperty(k, String(tv.vars[k]));
      }
    }
    if (s.lang && s.lang !== 'en') {
      document.documentElement.lang = s.lang;
      document.documentElement.classList.add('i18n-pending');
      setTimeout(function () {
        document.documentElement.classList.remove('i18n-pending');
      }, 1500);
    }
  } catch (e) {}
})();
