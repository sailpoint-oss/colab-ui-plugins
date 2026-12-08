import {
  Component, ChangeDetectionStrategy, inject, input, effect, untracked,
  ElementRef, afterNextRender, signal,
} from '@angular/core';
import { SPRINGS } from './motion';

interface Leaf { x: number; y: number; side: number; }

const W = 980;               // vine coordinate width (1 unit ≈ 1px)
const BASE_Y = 22;
const AMP = 3.6;
const waveY = (x: number) => BASE_Y + AMP * Math.sin(x / 58);

/**
 * Build the leaf anchor points along the vine. Most sprout upward; roughly every
 * third one hangs below the vine (side ≈ 180°) for a looser, more natural look.
 */
const LEAVES: Leaf[] = (() => {
  const out: Leaf[] = [];
  for (let x = 42, i = 0; x < W - 30; x += 70, i++) {
    const tilt = i % 2 === 0 ? -16 : 16;
    const down = i % 3 === 2;
    out.push({ x, y: waveY(x), side: down ? 180 + tilt * 0.8 : tilt });
  }
  return out;
})();

/** Sampled wavy vine path. */
const VINE_D: string = (() => {
  let d = `M0,${waveY(0).toFixed(2)}`;
  for (let x = 8; x <= W; x += 8) d += ` L${x},${waveY(x).toFixed(2)}`;
  return d;
})();

/** Small teardrop leaf, base at (0,0), tip up at (0,-17). */
const LEAF_D = 'M0,0 C7,-4 7,-13 0,-17 C-7,-13 -7,-4 0,0 Z';

/**
 * Solarpunk "growth path": a green vine under the breadcrumbs that grows to the
 * right as selections deepen, sprouting leaves with a springy pop as it passes
 * them, chased by a single electric-teal energy pulse.
 */
@Component({
  selector: 'arc-vine',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="'0 0 ' + W + ' 44'" [attr.width]="W" height="44" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="vineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="var(--arc-vine)" />
          <stop offset="1" stop-color="var(--arc-leaf)" />
        </linearGradient>
        <radialGradient id="leafGrad" cx="0.4" cy="0.3" r="0.9">
          <stop offset="0" stop-color="var(--arc-leaf)" />
          <stop offset="1" stop-color="var(--arc-leaf-deep)" />
        </radialGradient>
      </defs>

      <path #vine [attr.d]="d" stroke="url(#vineGrad)" stroke-width="4"
            stroke-linecap="round" />
      <path #pulse [attr.d]="d" stroke="var(--arc-energy)" stroke-width="4"
            stroke-linecap="round" opacity="0"
            style="filter:drop-shadow(0 0 5px var(--arc-energy))" />

      @for (lf of leaves; track $index) {
        <g [attr.transform]="'translate(' + lf.x + ',' + lf.y + ')'">
          <g class="leaf-body" [style.transform]="'scale(0) rotate(' + lf.side + 'deg)'">
            <path [attr.d]="leafD" fill="url(#leafGrad)" />
            <path d="M0,-1 L0,-13" stroke="var(--arc-leaf-deep)" stroke-width="1" opacity=".5" />
          </g>
        </g>
      }
    </svg>
  `,
  styles: `
    :host { display: block; height: 20px; margin: 2px 0 0 6px; overflow: visible; pointer-events: none; }
    svg { overflow: visible; display: block; }
    .leaf-body { transform-box: fill-box; transform-origin: 50% 100%; }
  `,
})
export class VineComponent {
  /** Target grow length in px (≈ right edge of the last breadcrumb). */
  readonly target = input<number>(0);

  protected readonly W = W;
  protected readonly d = VINE_D;
  protected readonly leafD = LEAF_D;
  protected readonly leaves = LEAVES;

  private readonly hostEl = inject(ElementRef).nativeElement as HTMLElement;
  private vineEl?: SVGPathElement;
  private pulseEl?: SVGPathElement;
  private leafEls: SVGGElement[] = [];
  private pathLen = W;
  private readonly ready = signal(false);
  private sprouted = new Set<number>();
  private prevTarget = 0;

  constructor() {
    afterNextRender(() => {
      this.vineEl = this.hostEl.querySelector('path') as SVGPathElement;
      this.pulseEl = this.hostEl.querySelectorAll('path')[1] as SVGPathElement;
      this.leafEls = [...this.hostEl.querySelectorAll<SVGGElement>('.leaf-body')];
      this.pathLen = this.vineEl.getTotalLength();
      this.vineEl.style.strokeDasharray = String(this.pathLen);
      this.vineEl.style.strokeDashoffset = String(this.pathLen);
      this.ready.set(true);
    });

    effect(() => {
      const t = this.target();
      if (!this.ready()) return;
      untracked(() => this.grow(t));
    });
  }

  private reduced(): boolean {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private grow(target: number): void {
    const reveal = Math.max(0, Math.min(1, target / W));
    const revealLen = this.pathLen * reveal;
    const forward = target > this.prevTarget + 1;
    const dur = SPRINGS.gentle.duration;

    if (this.vineEl) {
      const to = this.pathLen - revealLen;
      if (this.reduced()) {
        this.vineEl.style.strokeDashoffset = String(to);
      } else {
        this.vineEl.animate(
          [{ strokeDashoffset: getComputedStyle(this.vineEl).strokeDashoffset }, { strokeDashoffset: String(to) }],
          { duration: dur, easing: SPRINGS.gentle.easing, fill: 'both' },
        );
      }
    }

    // Sprout / retract leaves as the front passes them.
    this.leaves.forEach((lf, i) => {
      const inside = lf.x <= target;
      const body = this.leafEls[i];
      if (!body) return;
      if (inside && !this.sprouted.has(i)) {
        this.sprouted.add(i);
        const delay = this.reduced() ? 0 : Math.max(0, (lf.x / Math.max(target, 1)) * dur - 40);
        body.animate(
          [
            { transform: `scale(0) rotate(${lf.side - 22}deg)` },
            { transform: `scale(1) rotate(${lf.side}deg)` },
          ],
          this.reduced()
            ? { duration: 0, fill: 'both' }
            : { duration: 620, easing: SPRINGS.wobble.easing, delay, fill: 'both' },
        );
      } else if (!inside && this.sprouted.has(i)) {
        this.sprouted.delete(i);
        body.animate(
          [{ transform: `scale(1) rotate(${lf.side}deg)` }, { transform: `scale(0) rotate(${lf.side - 22}deg)` }],
          { duration: 260, easing: 'cubic-bezier(.5,0,.85,.3)', fill: 'both' },
        );
      }
    });

    // Teal energy pulse chases the growth, once, forward only.
    if (forward && this.pulseEl && !this.reduced() && revealLen > 8) {
      const pulse = this.pulseEl;
      pulse.style.strokeDasharray = `22 ${this.pathLen}`;
      pulse.animate(
        [
          { strokeDashoffset: this.pathLen, opacity: 0, offset: 0 },
          { opacity: 1, offset: 0.12 },
          { opacity: 1, offset: 0.82 },
          { strokeDashoffset: this.pathLen - revealLen, opacity: 0, offset: 1 },
        ],
        { duration: dur + 160, easing: 'cubic-bezier(.32,0,.2,1)', delay: 90 },
      );
    }

    this.prevTarget = target;
  }
}
