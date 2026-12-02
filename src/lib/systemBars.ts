import { Capacitor, registerPlugin } from '@capacitor/core';

// Native side: android/.../SystemBarsPlugin.java. The app draws edge-to-edge,
// so the web layer pads itself with these sizes (in CSS px).
interface Insets { top: number; bottom: number; left: number; right: number }
interface SystemBarsPlugin {
  getInsets(): Promise<Insets>;
  setStyle(opts: { dark: boolean }): Promise<void>;
  addListener(event: 'insetsChange', cb: (i: Insets) => void): Promise<{ remove: () => void }>;
}

const SystemBars = registerPlugin<SystemBarsPlugin>('SystemBars');

const applyInsets = (i: Insets) => {
  const s = document.documentElement.style;
  s.setProperty('--safe-top', `${i.top}px`);
  s.setProperty('--safe-bottom', `${i.bottom}px`);
  s.setProperty('--safe-left', `${i.left}px`);
  s.setProperty('--safe-right', `${i.right}px`);
};

const isDark = () => document.documentElement.classList.contains('dark');

/** Matches the status bar icons and the browser chrome colour to the theme. */
const syncTheme = () => {
  const dark = isDark();
  const meta = document.querySelector('meta[name="theme-color"]') ?? Object.assign(document.createElement('meta'), { name: 'theme-color' });
  meta.setAttribute('content', dark ? '#0c1410' : '#f6faf6');
  if (!meta.parentNode) document.head.appendChild(meta);
  if (Capacitor.isNativePlatform()) SystemBars.setStyle({ dark }).catch(() => {});
};

export function initSystemBars() {
  syncTheme();
  new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  if (Capacitor.getPlatform() !== 'android') return; // web & iOS use env(safe-area-inset-*)
  SystemBars.getInsets().then((i) => i.top > 0 && applyInsets(i)).catch(() => {});
  SystemBars.addListener('insetsChange', applyInsets).catch(() => {});
}
