import {
  Component, ChangeDetectionStrategy, inject, input, ElementRef, afterNextRender,
  NgZone, DestroyRef,
} from '@angular/core';

/**
 * Tier-1 2D background: a hand-painted Ghibli-style landscape (`scene-base.webp`,
 * tree anchored on the right) with a few small elements brought to life live —
 * NO video, NO gif. Everything is DOM/CSS/SVG on the compositor.
 *
 * Layers (back → front): a sky→ground gradient colour-matched to the painting's
 * left edge (only ever visible as the painting's left-fade on ultra-wide
 * screens) · the painting, flush-right, its left edge masked to transparent so
 * it bleeds off / dissolves into the gradient rather than hard-cropping ·
 * slow-drifting cloud cut-outs lifted from the reference art · two gently-bobbing
 * floating wind turbines · a transparent cut-out of the painting's foliage
 * (`scene-tree.webp`, keyed on green-vs-blue) pinned in perfect register over
 * the painting, so clouds pass BEHIND the canopy · a cream scrim that mutes ONLY
 * the background planes (foreground stays crisp) · twinkling falling leaves ·
 * clumps of triangular grass blades swaying along the full bottom edge.
 *
 * `progress` (0..1) comes from the stage and gently scales leaf fall-rate and
 * count as the user makes selections (a calm sprinkle → a livelier drift).
 *
 * Performance posture: clouds + grass are pure CSS keyframes (transform/opacity
 * only). Leaves are a tiny pool of WAAPI animations spawned on a timer that runs
 * OUTSIDE Angular's zone and pauses when the tab is hidden. Honors
 * prefers-reduced-motion (static painting, no spawns, no sway).
 */

interface Blade {
  id: number;
  x: number;        // % across the bottom (clump base)
  w: number;        // px
  h: number;        // px
  lean: number;     // deg fan angle + base lean
  amp: number;      // deg sway amplitude
  dur: number;      // s
  delay: number;    // s (negative → phase offset)
  z: number;
  fill: string;
}

interface Cloud { src: string; style: string; }

/**
 * Cloud cut-outs lifted from the reference art. cloud-001 is cropped at the top,
 * so it must stay flush with the top of the screen; the rest sit near their
 * reference positions. Widths are %vw ≈ their size in the 1536-wide reference,
 * so the proportions match. Drift is slow (long durations) per the brief.
 */
const CLOUD_DEFS: { src: string; w: number; top: number; dur: number; x0: number }[] = [
  { src: 'cloud-001.webp', w: 46, top: 0,  dur: 300, x0: 5 },  // flush to top (cropped)
  { src: 'cloud-003.webp', w: 29, top: 6,  dur: 350, x0: 46 },
  { src: 'cloud-004.webp', w: 35, top: 13, dur: 290, x0: 62 },
  { src: 'cloud-002.webp', w: 36, top: 22, dur: 260, x0: 22 },
  { src: 'cloud-005.webp', w: 18, top: 30, dur: 330, x0: 80 },
];

interface Turbine { src: string; style: string; }

/**
 * Floating solarpunk wind turbines, tethered by long cables (included in the
 * cut-outs). Positioned in VIEWPORT units so both stay in frame at any width
 * down to the minimum; the larger left one bleeds slightly off the left edge for
 * balance. Heights are %vh so they scale with the height-anchored scene. They
 * sit BELOW the tree-cut occluder, so the cables disappear behind the ground.
 */
const TURBINE_DEFS: { src: string; left: number; top: number; h: number; amp: number; dur: number; delay: number }[] = [
  // h is the FULL image height in %vh (incl. cable); body sits at the top. turbine-01
  // is 337×902 so h=105 keeps the body ≈36vh and runs the long cable down past the ground.
  // Bob is driven by the Web Animations API (see bobTurbines) — distinct amp/dur/delay
  // per turbine keeps them visibly out of sync.
  { src: 'turbine-01.webp', left: -3, top: 9,  h: 105, amp: 6, dur: 5,   delay: 0 },    // larger, upper-left, bleeds off left
  { src: 'turbine-02.webp', left: 11, top: 42, h: 48,  amp: 9, dur: 8.5, delay: -3.2 }, // smaller/lower — slower, deeper, out of phase
];

/** Canopy greens (sampled from this tree) plus a few "turning"/autumn oddballs. */
const LEAF_COLORS = [
  '#4f6d49', '#657f5a', '#5b805a', '#5b7d4c', '#688b4f', '#7a9a52', // greens (weighted)
  '#4f6d49', '#657f5a', '#5b805a', '#9bbf5a',                       // + a bright highlight
  '#c98a3f', '#d98a4a', '#e0b24a', '#b05a37', '#b5892f',            // turning/autumn oddballs
];
const BLADE_FILLS = ['#5b7f33', '#6f9a3e', '#4e7a2c', '#80a84a', '#8a9a52', '#9db36a'];
/** A few odd blades drawn from these warm autumn tones (ochre/gold/rust) for contrast. */
const BLADE_AUTUMN = ['#c6992f', '#caa94e', '#a6602f', '#b58a3a', '#9c6a33'];
/** Slim, pointed, slightly-curved blade (tip up, base at bottom) in a 12×160 box. */
const BLADE_PATH = 'M3.4,160 C4.3,96 4.2,46 6,0 C7.8,46 7.7,96 8.6,160 Z';

@Component({
  selector: 'arc-scene-bg',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <img class="photo" src="scene-base.webp" alt="" aria-hidden="true" decoding="async" fetchpriority="high" />

    <svg class="defs" width="0" height="0" aria-hidden="true">
      <defs>
        <path id="arc-blade" [attr.d]="bladePath" />
      </defs>
    </svg>

    <div class="clouds" aria-hidden="true">
      @for (c of clouds; track c.src) {
        <img class="cloud" [src]="c.src" [style]="c.style" alt="" aria-hidden="true" decoding="async" />
      }
    </div>

    <div class="turbines" aria-hidden="true">
      @for (t of turbines; track t.src) {
        <img class="turbine" [src]="t.src" [style]="t.style" alt="" aria-hidden="true" decoding="async" />
      }
    </div>

    <img class="tree-cut" src="scene-tree.webp" alt="" aria-hidden="true" decoding="async" />

    <div class="scrim" aria-hidden="true"></div>

    <div #leaves class="leaves" aria-hidden="true"></div>

    <div class="grass" aria-hidden="true">
      @for (b of blades; track b.id) {
        <svg class="blade" viewBox="0 0 12 160" preserveAspectRatio="none"
             [style.left.%]="b.x" [style.width.px]="b.w" [style.height.px]="b.h" [style.z-index]="b.z"
             [style.--lean]="b.lean + 'deg'" [style.--amp]="b.amp + 'deg'"
             [style.--dur]="b.dur + 's'" [style.--delay]="b.delay + 's'">
          <use href="#arc-blade" [attr.fill]="b.fill" />
        </svg>
      }
    </div>
  `,
  styles: `
    :host {
      position: absolute; inset: 0; z-index: 0; overflow: hidden; pointer-events: none;
      /* Background "recede" treatment — all off by default. To soften the painting
         again (legibility), dial these up, e.g. blur 1px / sat .86 / scrim 1. */
      --scene-blur: 0px;
      --scene-sat: 1;
      --scrim-opacity: 0;
      /* Vertical sky→ground gradient matched to the painting's left column, so the
         masked left edge dissolves seamlessly on screens wider than the art. */
      background: linear-gradient(180deg,
        #7099ab 0%, #7caab7 14%, #99b6be 30%, #a5c3c1 44%,
        #c9c9bf 54%, #bbb9bc 64%, #c7c7c7 73%, #d0c9b9 82%,
        #7a6530 90%, #9f955a 96%, #8f8550 100%);
    }
    .defs { position: absolute; }

    .photo, .tree-cut {
      position: absolute; top: 0; right: 0; height: 100%; width: auto; display: block;
      filter: saturate(var(--scene-sat)) blur(var(--scene-blur));
      -webkit-mask-image: linear-gradient(to right, transparent 0, #000 clamp(44px, 9%, 240px));
      mask-image: linear-gradient(to right, transparent 0, #000 clamp(44px, 9%, 240px));
    }
    .photo { z-index: 1; }
    /* Same source geometry as .photo → perfect register; occludes the clouds so
       they pass behind the canopy, and the turbines so their cables pass behind
       the ground. Above the scrim, so the tree stays a touch crisper than the
       distant (muted) mountains — reads as depth. */
    .tree-cut { z-index: 5; }

    /* Floating turbines — above the clouds, below the tree-cut (so cables hide
       behind the ground). Viewport-anchored (left/top inline) so both stay in
       frame at any width; heights set inline in %vh. */
    .turbines { position: absolute; inset: 0; z-index: 4; }
    .turbine { position: absolute; width: auto; transform: translateY(0); will-change: transform; }

    /* Full-height band so a cloud's top:0 sits flush with the top of the screen. */
    .clouds { position: absolute; inset: 0; z-index: 3; }
    .cloud {
      position: absolute; left: 0; height: auto;   /* width set inline; aspect preserved */
      /* Resting position (used as-is under reduced-motion); the drift animation
         overrides it when motion is allowed. */
      transform: translateX(var(--x0, 40vw)); will-change: transform;
    }

    /* Cream veil over the PAINTING only (clouds + foreground sit above it) — mutes
       the art, esp. left under the breadcrumb/content, for UI legibility.
       Strength driven by --scrim-opacity (0 = no fade). */
    .scrim {
      position: absolute; inset: 0; z-index: 2; opacity: var(--scrim-opacity);
      background:
        linear-gradient(90deg, rgba(246,239,224,.55) 0%, rgba(246,239,224,.2) 36%, rgba(246,239,224,0) 62%),
        linear-gradient(180deg, rgba(246,239,224,.28) 0%, rgba(246,239,224,0) 26%);
    }

    .leaves { position: absolute; inset: 0; z-index: 6; }
    /* NOTE: leaves are created in JS (document.createElement) so they do NOT receive
       Angular's view-encapsulation attribute — scoped .leaf styles would not match.
       All leaf styling is therefore set inline in spawnLeaf(). */

    .grass { position: absolute; left: 0; right: 0; bottom: 0; height: clamp(90px, 15vh, 190px); z-index: 7; }
    .blade {
      position: absolute; bottom: -2px; transform-origin: 50% 100%;
      transform: rotate(var(--lean)); overflow: visible;
    }

    @media (prefers-reduced-motion: no-preference) {
      .cloud { animation: arc-drift var(--dur) linear var(--delay) infinite; }
      .blade { animation: arc-sway var(--dur) ease-in-out var(--delay) infinite alternate; }
      /* Turbine bob is driven by the Web Animations API (bobTurbines). */
    }
    /* NOTE: @keyframes arc-drift / arc-sway are defined in GLOBAL styles.scss, not here.
       Angular scopes @keyframes declared inside a component but — in production builds —
       does not rewrite the animation-name references to match (esp. inside @media), so
       the clouds/grass silently stop. Keeping the keyframes global keeps them resolvable. */
  `,
})
export class SceneBackgroundComponent {
  /** 0 = calm sprinkle of leaves … 1 = livelier drift (driven by selections). */
  readonly progress = input<number>(0);

  protected readonly bladePath = BLADE_PATH;
  protected readonly blades: Blade[] = [];
  protected readonly clouds: Cloud[] = [];
  protected readonly turbines: Turbine[] = [];

  private readonly hostEl = inject(ElementRef).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private seed = 0x9e3779b1;

  private timer = 0;
  private live = 0;
  private readonly running = new Set<Animation>();

  constructor() {
    this.blades.push(...this.buildBlades());
    this.clouds.push(...this.buildClouds());
    this.turbines.push(...this.buildTurbines());

    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (this.reduced()) return;
      this.zone.runOutsideAngular(() => {
        this.bobTurbines();
        for (let i = 0; i < 6; i++) this.spawnLeaf(true); // seed a few, mid-fall, so the sky isn't empty
        this.scheduleLeaf(500);
      });
    });
    destroyRef.onDestroy(() => this.dispose());
  }

  private reduced(): boolean {
    return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Deterministic RNG → stable layout across renders/screenshots. */
  private rnd(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  private range(a: number, b: number): number { return a + (b - a) * this.rnd(); }
  private pick<T>(arr: T[]): T { return arr[Math.floor(this.rnd() * arr.length)]; }

  /** Clumps of blades fanning from a common base, scattered across the bottom. */
  private buildBlades(): Blade[] {
    const out: Blade[] = [];
    let id = 0;
    const clumps = 30;
    for (let c = 0; c < clumps; c++) {
      const cx = ((c + 0.5) / clumps) * 100 + this.range(-2.4, 2.4);
      const hero = this.rnd() < 0.3;             // occasional taller foreground clump
      const n = 5 + Math.floor(this.rnd() * 4);  // 5–8 blades per fan
      const spread = this.range(20, 38);         // fan half-angle (upright tuft)
      const baseLean = this.range(-8, 8);        // whole clump leans slightly
      const dur = this.range(2.8, 4.6);
      const delay = -this.range(0, 4);
      const hMax = this.range(hero ? 132 : 78, hero ? 196 : 130);
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);   // 0..1 across the fan
        const fan = (t - 0.5) * 2 * spread;      // -spread..+spread
        const edge = Math.cos((t - 0.5) * Math.PI); // 1 centre → ~0 edges
        out.push({
          id: id++,
          x: cx + this.range(-1.4, 1.4),
          w: this.range(9, 15),
          h: hMax * (0.58 + 0.42 * edge),        // centre blades tallest
          lean: baseLean + fan,
          amp: this.range(2, 4.6),
          dur: dur + this.range(-0.3, 0.3),
          delay: delay - this.range(0, 0.4),
          z: Math.round(hMax * (0.58 + 0.42 * edge)),
          fill: this.rnd() < 0.13 ? this.pick(BLADE_AUTUMN) : this.pick(BLADE_FILLS),
        });
      }
    }
    return out;
  }

  /**
   * Build the cloud layer from the reference cut-outs (see CLOUD_DEFS). Each
   * cloud drifts slowly right→left and loops; --delay is chosen so its initial
   * on-screen position matches its reduced-motion resting spot (--x0).
   */
  private buildClouds(): Cloud[] {
    const START = 118, END = -70, SPAN = START - END; // vw travel (fully off-screen both ends)
    return CLOUD_DEFS.map((c) => {
      const delay = -((START - c.x0) / SPAN) * c.dur;  // phase so it starts near x0
      const style =
        `top:${c.top}%;width:${c.w}vw;` +
        `--x0:${c.x0}vw;--dur:${c.dur}s;--delay:${delay.toFixed(1)}s;`;
      return { src: c.src, style };
    });
  }

  /** Build the two floating turbines from TURBINE_DEFS (static, viewport-anchored). */
  private buildTurbines(): Turbine[] {
    return TURBINE_DEFS.map((t) => ({
      src: t.src,
      style: `left:${t.left}vw;top:${t.top}vh;height:${t.h}vh;`,
    }));
  }

  /**
   * Gentle up/down bob via the Web Animations API — distinct amplitude, duration,
   * and (negative) delay per turbine so they drift in and out of phase rather than
   * bobbing in lockstep. WAAPI avoids Angular's @keyframes name-scoping entirely.
   */
  private bobTurbines(): void {
    const els = this.hostEl.querySelectorAll<HTMLElement>('.turbine');
    els.forEach((el, i) => {
      const d = TURBINE_DEFS[i];
      if (!d) return;
      const anim = el.animate(
        [{ transform: `translateY(${-d.amp}px)` }, { transform: `translateY(${d.amp}px)` }],
        {
          duration: d.dur * 1000,
          delay: d.delay * 1000,       // negative → starts part-way through (phase offset)
          direction: 'alternate',
          iterations: Infinity,
          easing: 'ease-in-out',
        },
      );
      this.running.add(anim);
    });
  }

  /** Reschedule the next leaf; rate rises slightly with progress. */
  private scheduleLeaf(delay?: number): void {
    const p = this.progress();
    const gap = delay ?? this.range(500, 1400) / (1 + p * 1.6);
    this.timer = setTimeout(() => {
      if (!document.hidden) this.spawnLeaf();
      this.scheduleLeaf();
    }, gap) as unknown as number;
  }

  /** @param advance start the leaf already part-way through its fall (seeding). */
  private spawnLeaf(advance = false): void {
    const max = 5 + Math.round(this.progress() * 5);
    if (this.live >= max) return;
    const w = this.hostEl.clientWidth || 1200;
    const h = this.hostEl.clientHeight || 700;

    const size = this.range(12, 20);   // bigger, to match this tree's larger leaves
    const startX = this.range(0.52, 0.9) * w;
    const startY = this.range(0.04, 0.3) * h;
    const grassY = h * this.range(0.74, 0.82);
    const fall = Math.max(60, grassY - startY);

    const leaf = document.createElement('span');
    leaf.className = 'leaf';
    // All styling inline — JS-created nodes don't get Angular's scoped-style attribute.
    Object.assign(leaf.style, {
      position: 'absolute', top: '0', left: '0',
      width: `${(size * 0.72).toFixed(1)}px`, height: `${size.toFixed(1)}px`,
      background: this.pick(LEAF_COLORS),
      borderRadius: '0 100% 0 100%',   // pointed-oval leaf; scaleX "twinkle" turns it edge-on
      boxShadow: '0 1px 2px rgba(40,60,20,.3)',
      willChange: 'transform, opacity',
    } as Partial<CSSStyleDeclaration>);
    this.hostEl.querySelector('.leaves')!.appendChild(leaf);

    // Flutter down: leftward drift + sway, continuous rotation, and a scaleX
    // "twinkle" (edge-on → flat) that reads as the leaf turning as it falls.
    const driftLeft = -this.range(120, 320);  // sweep out from under the canopy into open sky (where they read)
    const swayAmp = this.range(14, 42);
    const swayFreq = this.range(1.4, 2.6);
    const twinkleFreq = this.range(2.2, 3.6);
    const rotTotal = this.range(160, 420) * (this.rnd() < 0.5 ? -1 : 1);
    const steps = 16;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ty = fall * (t * (0.62 + 0.38 * t));                 // gentle gravity ease-in
      const tx = driftLeft * t + swayAmp * Math.sin(t * Math.PI * swayFreq);
      const rot = rotTotal * t;
      const sx = 0.26 + 0.74 * Math.abs(Math.cos(t * Math.PI * twinkleFreq));
      const op = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
      frames.push({
        transform: `translate(${(startX + tx).toFixed(1)}px,${(startY + ty).toFixed(1)}px) ` +
          `rotate(${rot.toFixed(0)}deg) scaleX(${sx.toFixed(3)})`,
        opacity: op,
      });
    }

    this.live++;
    const duration = this.range(6800, 12000);
    const anim = leaf.animate(frames, { duration, easing: 'linear', fill: 'forwards' });
    if (advance) anim.currentTime = this.range(0, duration * 0.6); // seeded leaf starts mid-fall
    this.running.add(anim);
    const done = () => { this.running.delete(anim); leaf.remove(); this.live--; };
    anim.finished.then(done).catch(done);
  }

  private dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = 0;
    for (const a of this.running) { try { a.cancel(); } catch { /* ignore */ } }
    this.running.clear();
  }
}
