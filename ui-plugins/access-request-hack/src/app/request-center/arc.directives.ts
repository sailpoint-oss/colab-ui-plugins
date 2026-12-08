import { Directive, ElementRef, inject, input, afterNextRender, HostListener, OnDestroy } from '@angular/core';
import { enter, jiggle, countUp, SPRINGS, type SpringName } from './motion';

/**
 * Plays the drop-in-and-settle entrance once the element is in the DOM.
 * `arcEnter` is the stagger index; siblings pass 0,1,2… for the rain-down cascade.
 */
@Directive({ selector: '[arcEnter]' })
export class ArcEnterDirective {
  readonly index = input<number>(0, { alias: 'arcEnter' });
  readonly spring = input<SpringName>('bouncy', { alias: 'arcEnterSpring' });
  readonly from = input<'top' | 'scale'>('top', { alias: 'arcEnterFrom' });
  readonly stagger = input<number>(55, { alias: 'arcEnterStagger' });

  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    afterNextRender(() => {
      const idx = this.index();
      const stagger = this.stagger();
      enter(el, { index: idx, stagger, spring: this.spring(), from: this.from() });
      // Any [data-jiggle] child carries the motion and settles a beat later.
      const inner = el.querySelector<HTMLElement>('[data-jiggle]');
      if (inner) jiggle(inner, idx * stagger + SPRINGS.bouncy.duration * 0.46);
    });
  }
}

/** Tweens the element's text from 0 up to `arcCount`, easing out. */
@Directive({ selector: '[arcCount]' })
export class ArcCountDirective {
  readonly to = input.required<number>({ alias: 'arcCount' });
  readonly delay = input<number>(260, { alias: 'arcCountDelay' });

  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    afterNextRender(() => {
      el.textContent = '0';
      setTimeout(() => countUp(el, this.to()), this.delay());
    });
  }
}

/** A cartoonish tooltip bubble that springs up from the host on hover/focus. */
@Directive({ selector: '[arcTip]' })
export class TooltipDirective implements OnDestroy {
  readonly text = input.required<string>({ alias: 'arcTip' });
  private readonly host = inject(ElementRef).nativeElement as HTMLElement;
  private bubble?: HTMLElement;

  @HostListener('mouseenter') @HostListener('focus')
  protected show(): void {
    if (this.bubble) return;
    const b = document.createElement('div');
    b.className = 'arc-tip-bubble';
    b.textContent = this.text();
    b.style.opacity = '0';
    b.style.transformOrigin = 'bottom center';
    document.body.appendChild(b);
    const r = this.host.getBoundingClientRect();
    const bb = b.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left + r.width / 2 - bb.width / 2, innerWidth - bb.width - 8));
    b.style.left = `${Math.round(left)}px`;
    b.style.top = `${Math.round(r.top - bb.height - 12)}px`;
    this.bubble = b;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    b.animate(
      [
        { opacity: 0, transform: 'translateY(8px) scale(.5) rotate(-1.5deg)' },
        { opacity: 1, transform: 'translateY(0) scale(1) rotate(-1.5deg)' },
      ],
      reduce ? { duration: 1, fill: 'both' } : { duration: SPRINGS.bouncy.duration, easing: SPRINGS.bouncy.easing, fill: 'both' },
    );
  }

  @HostListener('mouseleave') @HostListener('blur')
  protected hide(): void {
    const b = this.bubble;
    if (!b) return;
    this.bubble = undefined;
    b.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(4px) scale(.7) rotate(-1.5deg)' }],
      { duration: 150, easing: 'ease-in', fill: 'both' }).finished.then(() => b.remove()).catch(() => b.remove());
  }

  ngOnDestroy(): void { this.bubble?.remove(); this.bubble = undefined; }
}
