// Draggable dividers between the playground's panels. Each divider sets a CSS
// variable (--split-x or --split-y) on its grid as a percentage, which the grid
// in style.css uses for the first panel's size. Sizes are saved between visits.

const STORAGE_KEY = 'malluscript:panels';
// Limits in percent, so no panel can be squeezed too small. The editor needs room for its Run controls.
const LIMITS = { x: [25, 75], y: [15, 85] } as const;
const DOUBLE_CLICK_MS = 350;
const KEY_STEP = 2; // percent per arrow-key press

type Axis = 'x' | 'y';
type Saved = Partial<Record<Axis, number>>;

function load(): Saved {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Saved;
  } catch {
    return {};
  }
}

function save(saved: Saved): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    /* sizes just won't be remembered */
  }
}

function setup(splitter: HTMLElement, grid: HTMLElement, axis: Axis, saved: Saved): void {
  const prop = `--split-${axis}`;
  const [min, max] = LIMITS[axis];
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  let lastDown = 0;

  const set = (percent: number | undefined) => {
    if (percent === undefined) {
      grid.style.removeProperty(prop);
      splitter.removeAttribute('aria-valuenow');
    } else {
      grid.style.setProperty(prop, `${percent}%`);
      splitter.setAttribute('aria-valuenow', String(Math.round(percent)));
    }
    saved[axis] = percent;
    save(saved);
  };

  /** The grid's content box along this axis: where it starts and how big it is. */
  const box = () => {
    const r = grid.getBoundingClientRect();
    const cs = getComputedStyle(grid);
    return axis === 'x'
      ? { start: r.left + parseFloat(cs.paddingLeft), size: r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) }
      : { start: r.top + parseFloat(cs.paddingTop), size: r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) };
  };

  /** Where the pointer is, as a percent of the grid. */
  const percentAt = (e: PointerEvent) => {
    const { start, size } = box();
    return (((axis === 'x' ? e.clientX : e.clientY) - start) / size) * 100;
  };

  /** The first panel's current size as a percent (also works before anything was dragged). */
  const current = () => {
    const a = (splitter.previousElementSibling as HTMLElement).getBoundingClientRect();
    return ((axis === 'x' ? a.width : a.height) / box().size) * 100;
  };

  splitter.setAttribute('aria-valuemin', String(min));
  splitter.setAttribute('aria-valuemax', String(max));
  if (saved[axis] !== undefined) set(clamp(saved[axis]!));

  splitter.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    // Double-click puts the panels back to their original sizes. (Detected here, because
    // capturing the pointer below stops the browser from sending its own dblclick.)
    if (e.timeStamp - lastDown < DOUBLE_CLICK_MS) {
      lastDown = 0;
      set(undefined);
      return;
    }
    lastDown = e.timeStamp;
    splitter.setPointerCapture(e.pointerId);
    splitter.classList.add('dragging');
    document.body.classList.add('resizing', `resizing-${axis}`);

    let moved = false;
    const move = (ev: PointerEvent) => {
      moved = true;
      set(clamp(percentAt(ev)));
    };
    const stop = () => {
      if (moved) lastDown = 0; // a drag, not a click: it can't start a double-click
      splitter.classList.remove('dragging');
      document.body.classList.remove('resizing', `resizing-${axis}`);
      splitter.removeEventListener('pointermove', move);
      splitter.removeEventListener('pointerup', stop);
      splitter.removeEventListener('pointercancel', stop);
    };
    splitter.addEventListener('pointermove', move);
    splitter.addEventListener('pointerup', stop);
    splitter.addEventListener('pointercancel', stop);
  });

  splitter.addEventListener('keydown', (e) => {
    const back = axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
    const forward = axis === 'x' ? 'ArrowRight' : 'ArrowDown';
    if (e.key === back || e.key === forward) {
      e.preventDefault();
      set(clamp(current() + (e.key === forward ? KEY_STEP : -KEY_STEP)));
    } else if (e.key === 'Home' || e.key === 'Escape') {
      e.preventDefault();
      set(undefined);
    }
  });
}

export function initSplitters(): void {
  const saved = load();
  const layout = document.querySelector<HTMLElement>('.layout');
  const side = document.querySelector<HTMLElement>('.side');
  const x = document.querySelector<HTMLElement>('.splitter-x');
  const y = document.querySelector<HTMLElement>('.splitter-y');
  if (layout && x) setup(x, layout, 'x', saved);
  if (side && y) setup(y, side, 'y', saved);
}
