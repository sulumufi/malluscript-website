// Light / dark theme. The page's <head> sets data-theme before anything is drawn
// (see the inline script in index.html and docs.html); this wires up the flip switch.

type Theme = 'light' | 'dark';

const STORAGE_KEY = 'malluscript:theme';
const META_COLORS: Record<Theme, string> = { dark: '#0b111c', light: '#f4f6fa' };
const systemLight = matchMedia('(prefers-color-scheme: light)');

function savedTheme(): Theme | null {
  try {
    const t = localStorage.getItem(STORAGE_KEY);
    return t === 'light' || t === 'dark' ? t : null;
  } catch {
    return null; // storage can be blocked (private mode, strict settings)
  }
}

function current(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function apply(theme: Theme, button: HTMLButtonElement): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[theme]);
  // A switch that is "on" when the dark theme is on.
  button.setAttribute('aria-checked', String(theme === 'dark'));
  button.title = theme === 'dark' ? 'Iruttu (dark) — click for light' : 'Velicham (light) — click for dark';
}

export function initThemeToggle(button: HTMLButtonElement): void {
  apply(current(), button);
  button.addEventListener('click', () => {
    const next: Theme = current() === 'dark' ? 'light' : 'dark';
    apply(next, button);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* the theme still changes for this visit */
    }
  });
  // Until someone picks a theme here, follow the device setting as it changes.
  systemLight.addEventListener('change', (e) => {
    if (!savedTheme()) apply(e.matches ? 'light' : 'dark', button);
  });
}
