/**
 * Zero-dependency motion layer for the Request Center.
 *
 * Springs are expressed as native CSS `linear()` easing strings generated from a
 * damped-harmonic simulation, then handed to the Web Animations API. This gives a
 * true spring "settle" (with optional overshoot / wiggle) that runs on the
 * compositor via `transform` / `opacity` only — no layout thrash, no libraries.
 *
 * The whole personality of the app lives here: snappy start, playful overshoot,
 * eye-settling tail. Tune the presets, not the call sites.
 */

export interface SpringSpec {
  /** Angular frequency — higher = faster. */
  omega: number;
  /** Damping ratio — <1 overshoots (wiggle), ~1 critically damped, >1 sluggish. */
  zeta: number;
}

export interface Spring {
  easing: string;
  duration: number;
}

const prefersReduced = (): boolean =>
  typeof matchMedia !== 'undefined' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Simulate an under/over-damped spring settling from 0 → 1 and emit a native
 * `linear(...)` easing plus the wall-clock duration to full settle. Overshoot
 * (values > 1) is preserved — that is the "wiggle".
 */
export function spring({ omega, zeta }: SpringSpec, samples = 60): Spring {
  // Envelope e^(-zeta*omega*t) crosses ~0.1% here → visually settled.
  const settle = 6.9 / (zeta * omega);
  const wd = zeta < 1 ? omega * Math.sqrt(1 - zeta * zeta) : 0;
  const pts: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * settle;
    let p: number;
    if (zeta < 1) {
      // Underdamped — oscillatory approach with overshoot.
      p =
        1 -
        Math.exp(-zeta * omega * t) *
          (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
    } else {
      // Critically/over-damped — monotonic approach.
      p = 1 - Math.exp(-omega * t) * (1 + omega * t);
    }
    pts.push(Math.round(p * 1000) / 1000);
  }
  pts[pts.length - 1] = 1;
  return { easing: `linear(${pts.join(',')})`, duration: Math.round(settle * 1000) };
}

/** Named springs — the app's motion vocabulary. */
export const SPRINGS = {
  /** Default UI reaction: fast, a touch of overshoot. */
  snappy: spring({ omega: 18, zeta: 0.62 }),
  /** Entrances / celebratory: visible wiggle on settle. */
  bouncy: spring({ omega: 22, zeta: 0.42 }),
  /** Big surfaces (drawers): smooth, almost no overshoot. */
  gentle: spring({ omega: 15, zeta: 0.88 }),
  /** Loose, springy — several visible bounces (for the icon bob). */
  wobble: spring({ omega: 20, zeta: 0.28 }),
} as const;

export type SpringName = keyof typeof SPRINGS;

const NO_MOTION: KeyframeAnimationOptions = { duration: 0, fill: 'both' };

/**
 * Drop-in entrance: falls from above, scales up, and settles with a wiggle —
 * the signature "items rain down and jiggle" move.
 */
export function enter(
  el: HTMLElement,
  opts: { index?: number; stagger?: number; spring?: SpringName; from?: 'top' | 'scale' } = {},
): Animation {
  const s = SPRINGS[opts.spring ?? 'bouncy'];
  if (prefersReduced()) {
    return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' });
  }
  const delay = (opts.index ?? 0) * (opts.stagger ?? 55);
  const start =
    opts.from === 'scale'
      ? 'translate3d(0,0,0) scale(.7)'
      : 'translate3d(0,-46px,0) scale(.9)';
  return el.animate(
    [
      { opacity: 0, transform: start, offset: 0 },
      { opacity: 1, transform: 'translate3d(0,0,0) scale(1)', offset: 1 },
    ],
    { duration: s.duration, easing: s.easing, delay, fill: 'both' },
  );
}

/**
 * Exit a tile off-screen, fading as it nears the edge. `left`/`right` also swing
 * the card on its Y axis (a subtle door-turn) as it flies out; other directions
 * translate + shrink. Transform function lists match across keyframes so WAAPI
 * can interpolate them.
 */
export function exitTo(
  el: HTMLElement,
  dir: 'left' | 'right' | 'up' | 'down' | 'scale',
  index = 0,
): Animation {
  if (prefersReduced()) return el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' });
  const vw = typeof innerWidth !== 'undefined' ? innerWidth : 1512;
  const P = 'perspective(1100px) ';
  const pairs: Record<string, [string, string]> = {
    left: [P + 'translate3d(0,0,0) rotateY(0deg) scale(1)', P + `translate3d(${-vw * 0.58}px,0,0) rotateY(42deg) scale(.72)`],
    right: [P + 'translate3d(0,0,0) rotateY(0deg) scale(1)', P + `translate3d(${vw * 0.58}px,0,0) rotateY(-42deg) scale(.72)`],
    up: ['translate3d(0,0,0) scale(1)', 'translate3d(0,-118vh,0) scale(.62)'],
    down: ['translate3d(0,0,0) scale(1)', 'translate3d(0,118vh,0) scale(.62)'],
    scale: ['scale(1)', 'scale(.4)'],
  };
  const [from, to] = pairs[dir] ?? pairs['up'];
  // A clear press-in (squish held in place) before the launch, so the click
  // reads as a button press even though the element then leaves the screen.
  const dip = from.replace('scale(1)', 'scale(.86)');
  return el.animate(
    [
      { opacity: 1, transform: from, offset: 0 },
      { opacity: 1, transform: dip, offset: 0.26, easing: 'cubic-bezier(.3,0,.3,1)' },
      { opacity: 1, offset: 0.38 },
      { opacity: 0, transform: to, offset: 1 },
    ],
    { duration: 600, easing: 'cubic-bezier(.5,0,.85,.35)', delay: index * 45, fill: 'both' },
  );
}

/**
 * Exit like {@link exitTo}, but the card fades out early while a cyan cyber grid
 * fades in over it and rides off-screen still lit — the card "dissolves into its
 * cyber underpinning" on the way out. The grid is a throwaway overlay on <body>
 * (so the card's own opacity fade doesn't take it with it) flown with the exact
 * same transform. Only `.tile` cards get the grid; other elements just fly+fade.
 */
export function exitWithGrid(
  el: HTMLElement,
  dir: 'left' | 'right' | 'up' | 'down' | 'scale',
  index = 0,
): Animation {
  const vw = typeof innerWidth !== 'undefined' ? innerWidth : 1512;
  const P = 'perspective(1100px) ';
  const pairs: Record<string, [string, string]> = {
    left: [P + 'translate3d(0,0,0) rotateY(0deg) scale(1)', P + `translate3d(${-vw * 0.58}px,0,0) rotateY(48deg) scale(.72)`],
    right: [P + 'translate3d(0,0,0) rotateY(0deg) scale(1)', P + `translate3d(${vw * 0.58}px,0,0) rotateY(-48deg) scale(.72)`],
    up: ['translate3d(0,0,0) scale(1)', 'translate3d(0,-118vh,0) scale(.62)'],
    down: ['translate3d(0,0,0) scale(1)', 'translate3d(0,118vh,0) scale(.62)'],
    scale: ['scale(1)', 'scale(.4)'],
  };
  const [from, to] = pairs[dir] ?? pairs['up'];
  const dip = from.replace('scale(1)', 'scale(.86)');
  const opts: KeyframeAnimationOptions = {
    duration: 660, easing: 'cubic-bezier(.5,0,.85,.35)', delay: index * 45, fill: 'both',
  };

  if (prefersReduced()) {
    return el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: index * 30, fill: 'both' });
  }

  // Cyan grid overlay that outlives the card's fade (lives on <body>).
  if (el.classList.contains('tile')) {
    const r = el.getBoundingClientRect();
    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
      position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
      borderRadius: getComputedStyle(el).borderRadius, overflow: 'hidden', pointerEvents: 'none',
      zIndex: '60', opacity: '0',
      backgroundImage:
        'repeating-linear-gradient(90deg, var(--arc-grid) 0 1.6px, transparent 1.6px 26px),' +
        'repeating-linear-gradient(0deg, var(--arc-grid) 0 1.6px, transparent 1.6px 26px)',
      boxShadow: '0 0 20px -2px var(--arc-grid)',
    } as Partial<CSSStyleDeclaration>);
    document.body.appendChild(overlay);
    overlay
      .animate(
        [
          { opacity: 0, transform: from, offset: 0 },
          { opacity: 0, transform: dip, offset: 0.2 },
          { opacity: 0.95, offset: 0.5 },
          { opacity: 0.95, transform: to, offset: 1 },
        ],
        opts,
      )
      .finished.then(() => overlay.remove()).catch(() => overlay.remove());
  }

  // Card body: press-in, then fly while fading out early (gone by ~62%).
  return el.animate(
    [
      { opacity: 1, transform: from, offset: 0 },
      { opacity: 1, transform: dip, offset: 0.2, easing: 'cubic-bezier(.3,0,.3,1)' },
      { opacity: 1, offset: 0.3 },
      { opacity: 0, offset: 0.62 },
      { opacity: 0, transform: to, offset: 1 },
    ],
    opts,
  );
}

/**
 * A springy up/down "boing" for a child element (e.g. an icon) so it lands a
 * beat after the parent and reads with its own playful personality — a vertical
 * bob with several visible bounces. Call with a delay timed to the parent.
 */
export function jiggle(el: HTMLElement, delay = 0): Animation | null {
  if (prefersReduced()) return null;
  return el.animate(
    [
      { transform: 'translateY(-16px)', offset: 0 },
      { transform: 'translateY(0)', offset: 1 },
    ],
    { duration: 780, easing: SPRINGS.wobble.easing, delay, fill: 'both' },
  );
}

/** Run a set of animations and resolve when all have finished. */
export async function allDone(anims: Animation[]): Promise<void> {
  await Promise.all(anims.map((a) => a.finished.catch(() => void 0)));
}

/**
 * FLIP: capture positions, run `mutate` (which changes the DOM/layout), then
 * animate every element from its old box to its new one with a spring. Used for
 * "card takes focus / cards reshuffle".
 */
export function flip(
  els: HTMLElement[],
  mutate: () => void,
  springName: SpringName = 'snappy',
): Animation[] {
  const first = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
  mutate();
  const s = SPRINGS[springName];
  const anims: Animation[] = [];
  for (const el of els) {
    const a = first.get(el)!;
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left;
    const dy = a.top - b.top;
    const sx = a.width / (b.width || 1);
    const sy = a.height / (b.height || 1);
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) continue;
    anims.push(
      el.animate(
        [
          { transformOrigin: 'top left', transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` },
          { transformOrigin: 'top left', transform: 'translate(0,0) scale(1,1)' },
        ],
        prefersReduced() ? NO_MOTION : { duration: s.duration, easing: s.easing },
      ),
    );
  }
  return anims;
}

/** Bounce the cart chip (one-shot pop). */
export function bounceCart(): void {
  const cart = document.querySelector<HTMLElement>('.cart-chip');
  if (!cart || prefersReduced()) return;
  cart.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }],
    { duration: 460, easing: SPRINGS.bouncy.easing },
  );
}

/** Lob a colored dot from an element into the cart chip, then bounce the chip. */
export function flyToCart(from: HTMLElement, color: string): void {
  const cart = document.querySelector<HTMLElement>('.cart-chip');
  if (!cart || prefersReduced()) { bounceCart(); return; }
  const a = from.getBoundingClientRect();
  const b = cart.getBoundingClientRect();
  const dot = document.createElement('div');
  Object.assign(dot.style, {
    position: 'fixed', left: `${a.left + a.width / 2 - 13}px`, top: `${a.top + a.height / 2 - 13}px`,
    width: '26px', height: '26px', borderRadius: '50%', background: color, zIndex: '9999',
    pointerEvents: 'none', boxShadow: '0 6px 16px -4px rgba(74,48,32,.5)',
  } as CSSStyleDeclaration);
  document.body.appendChild(dot);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = dot.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0 },
      { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 70}px) scale(1.15)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${dx}px,${dy}px) scale(.2)`, opacity: 0.3, offset: 1 },
    ],
    { duration: 640, easing: 'cubic-bezier(.5,0,.3,1)' },
  );
  anim.finished.then(() => { dot.remove(); bounceCart(); }).catch(() => dot.remove());
}

/** Tween an integer counter, easing out — for the "count up" on tiles. */
export function countUp(el: HTMLElement, to: number, duration = 900): void {
  if (prefersReduced() || to === 0) {
    el.textContent = String(to);
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = String(Math.round(eased * to));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
