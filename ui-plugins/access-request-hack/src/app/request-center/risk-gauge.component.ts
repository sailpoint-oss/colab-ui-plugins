import {
  Component, ChangeDetectionStrategy, inject, input, ElementRef, afterNextRender,
} from '@angular/core';
import { SPRINGS, countUp } from './motion';
import type { RiskBand } from './data/mock-data';

const R = 52;
const CIRC = 2 * Math.PI * R;
const SWEEP = 0.75; // 3/4 ring
const ARC = CIRC * SWEEP;

/** Animated radial risk gauge — arc fills to the score, number counts up. */
@Component({
  selector: 'arc-risk-gauge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 140 140" width="150" height="150" [attr.data-band]="band()">
      <g transform="rotate(135 70 70)">
        <circle cx="70" cy="70" [attr.r]="R" fill="none" stroke="var(--arc-line)"
                stroke-width="12" stroke-linecap="round"
                [attr.stroke-dasharray]="arc + ' ' + circ" />
        <circle #val cx="70" cy="70" [attr.r]="R" fill="none" class="val"
                stroke-width="12" stroke-linecap="round"
                [attr.stroke-dasharray]="arc + ' ' + circ" [attr.stroke-dashoffset]="arc" />
      </g>
      <text #num x="70" y="68" text-anchor="middle" class="num">0</text>
      <text x="70" y="90" text-anchor="middle" class="lab">/ 100</text>
    </svg>
  `,
  styles: `
    :host { display: inline-flex; }
    .num { font: 800 34px var(--arc-font); fill: var(--arc-ink); }
    .lab { font: 600 12px var(--arc-font); fill: var(--arc-muted); }
    .val { transition: none; }
    svg[data-band=low] .val { stroke: var(--arc-risk-low); }
    svg[data-band=elevated] .val { stroke: var(--arc-risk-elevated); }
    svg[data-band=critical] .val { stroke: var(--arc-risk-critical); }
  `,
})
export class RiskGaugeComponent {
  readonly score = input.required<number>();
  readonly band = input.required<RiskBand>();

  protected readonly R = R;
  protected readonly circ = CIRC;
  protected readonly arc = ARC;

  private readonly hostEl = inject(ElementRef).nativeElement as HTMLElement;

  constructor() {
    afterNextRender(() => {
      const val = this.hostEl.querySelector('.val') as SVGCircleElement;
      const num = this.hostEl.querySelector('.num') as SVGTextElement;
      const target = ARC * (1 - this.score() / 100);
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) {
        val.style.strokeDashoffset = String(target);
        num.textContent = String(this.score());
        return;
      }
      val.animate(
        [{ strokeDashoffset: ARC }, { strokeDashoffset: target }],
        { duration: SPRINGS.gentle.duration + 200, easing: SPRINGS.snappy.easing, delay: 160, fill: 'both' },
      );
      setTimeout(() => countUp(num as unknown as HTMLElement, this.score(), 900), 160);
    });
  }
}
