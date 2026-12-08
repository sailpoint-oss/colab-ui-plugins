import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { FlowService } from '../flow.service';
import { IconComponent } from '../icon.component';
import { ArcEnterDirective } from '../arc.directives';

/** Final step — celebratory confirmation + indefinite "pending approval" loader. */
@Component({
  selector: 'arc-success',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ArcEnterDirective],
  template: `
    <div class="success">
      <div class="seal" data-tile [arcEnter]="0" arcEnterFrom="scale">
        <svg viewBox="0 0 120 120" width="132" height="132">
          <!-- Each shape is drawn twice: a wider near-black stroke underneath gives a
               cel-style outline (matches the painted tree/turbines); the colored stroke
               sits on top. Both share the draw-on animation so the outline reveals with it. -->
          <circle cx="60" cy="60" r="52" class="ring ring--out" />
          <circle cx="60" cy="60" r="52" class="ring" />
          <path d="M38 62 L54 78 L84 44" class="check check--out" />
          <path d="M38 62 L54 78 L84 44" class="check" />
        </svg>
      </div>

      <header class="step-head">
        <h1 class="step-title" [arcEnter]="1" arcEnterFrom="scale">Request sent!</h1>
        <p class="step-sub" data-tile [arcEnter]="2" arcEnterFrom="scale">{{ summary() }}</p>
      </header>

      <div class="pending" data-tile [arcEnter]="3" arcEnterFrom="scale">
        <span class="orbit" aria-hidden="true"></span>
        <span class="ptext">Pending approval…</span>
      </div>

      <button class="over" type="button" [arcEnter]="4" arcEnterFrom="scale" (click)="flow.startOver()">
        <arc-icon name="arrowLeft" [size]="18" /> Start a new request
      </button>
    </div>
  `,
  styles: `
    .success { display: flex; flex-direction: column; align-items: center; gap: 1rem; padding-top: 6vh; text-align: center; }
    .seal svg { overflow: visible; }
    .ring { fill: none; stroke: var(--arc-leaf); stroke-width: 8; stroke-linecap: round;
      stroke-dasharray: 327; stroke-dashoffset: 327; animation: draw-ring .7s .15s var(--arc-press) forwards; }
    .check { fill: none; stroke: var(--arc-leaf); stroke-width: 9; stroke-linecap: round; stroke-linejoin: round;
      stroke-dasharray: 90; stroke-dashoffset: 90; animation: draw-check .5s .6s ease-out forwards; }
    /* Black cel outline: same path, ~2px wider on each side, drawn underneath. */
    .ring--out  { stroke: #16100a; stroke-width: 12; }
    .check--out { stroke: #16100a; stroke-width: 13; }
    @keyframes draw-ring { to { stroke-dashoffset: 0; } }
    @keyframes draw-check { to { stroke-dashoffset: 0; } }

    h1 { margin-top: .5rem; }

    .pending {
      display: inline-flex; align-items: center; gap: .7rem; margin-top: .6rem; padding: .6rem 1.1rem;
      border-radius: 999px; background: var(--arc-surface); border: 1px solid var(--arc-line);
      box-shadow: var(--arc-shadow); color: var(--arc-ink); font-weight: 700;
    }
    .orbit {
      width: 22px; height: 22px; border-radius: 50%;
      border: 3px solid color-mix(in srgb, var(--arc-energy) 24%, var(--arc-line));
      border-top-color: var(--arc-energy); border-right-color: var(--arc-energy);
      box-shadow: 0 0 8px color-mix(in srgb, var(--arc-energy) 60%, transparent);
      animation: spin 1s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .over {
      margin-top: 1.4rem; display: inline-flex; align-items: center; gap: .45rem;
      padding: .8rem 1.5rem; border: 0; border-radius: 999px; cursor: pointer; font-family: inherit;
      font-weight: 800; font-size: 1.02rem; color: #fff; box-shadow: var(--arc-shadow);
      background: linear-gradient(150deg, var(--arc-terracotta), var(--arc-terracotta-deep));
    }
    .over:hover { transform: translateY(-2px); filter: brightness(1.05); }
    .over:active { transform: scale(.95); }

    @media (prefers-reduced-motion: reduce) {
      .ring, .check { animation: none; stroke-dashoffset: 0; }
      .orbit { animation-duration: 2s; }
    }
  `,
})
export class SuccessComponent {
  protected readonly flow = inject(FlowService);

  protected readonly summary = computed(() => {
    const n = this.flow.cart().length;
    const items = `${n} ${n === 1 ? 'item' : 'items'}`;
    if (this.flow.requestFor() === 'others') {
      const p = this.flow.people();
      const who = p.length === 1 ? p[0].name : `${p.length} people`;
      return `${items} requested for ${who}.`;
    }
    return `${items} requested for you.`;
  });
}
