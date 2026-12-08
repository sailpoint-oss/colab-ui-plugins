import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { ArcEnterDirective } from './arc.directives';

const MONTH = 'October 2026';
const OFFSET = 3; // fake starting weekday
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** A fake, fully-animated month picker. Day cells stagger in. */
@Component({
  selector: 'arc-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ArcEnterDirective],
  template: `
    <div class="cal">
      <div class="cal-head">
        <span class="chev">‹</span>
        <span class="month">{{ month }}</span>
        <span class="chev">›</span>
      </div>
      <div class="week">@for (w of week; track $index) { <span>{{ w }}</span> }</div>
      <div class="days">
        @for (o of offset; track $index) { <span class="pad"></span> }
        @for (d of days; track d; let i = $index) {
          <button class="day" type="button" [class.sel]="selected() === iso(d)"
                  [arcEnter]="i" [arcEnterStagger]="9" arcEnterFrom="scale" arcEnterSpring="snappy"
                  (click)="picked.emit(iso(d))">{{ d }}</button>
        }
      </div>
    </div>
  `,
  styles: `
    .cal { width: 250px; }
    .cal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: .5rem; }
    .month { font-weight: 800; color: var(--arc-ink); }
    .chev { color: var(--arc-muted); font-size: 1.2rem; padding: 0 .4rem; cursor: pointer; }
    .week { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; margin-bottom: .2rem; }
    .week span { text-align: center; font-size: .72rem; font-weight: 700; color: var(--arc-muted); }
    .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; }
    .pad { aspect-ratio: 1; }
    .day {
      aspect-ratio: 1; border: 0; border-radius: 10px; background: var(--arc-surface-2);
      font-family: inherit; font-weight: 700; font-size: .84rem; color: var(--arc-ink); cursor: pointer;
      transition: transform .15s var(--arc-press), background .15s, color .15s;
    }
    .day:hover { background: color-mix(in srgb, var(--arc-terracotta) 18%, var(--arc-surface)); }
    .day:active { transform: scale(.88); }
    .day.sel { background: var(--arc-terracotta); color: #fff; }
  `,
})
export class CalendarComponent {
  readonly selected = input<string | null>(null);
  readonly picked = output<string>();

  protected readonly month = MONTH;
  protected readonly week = WEEK;
  protected readonly days = DAYS;
  protected readonly offset = Array.from({ length: OFFSET });

  protected iso(d: number): string {
    return `2026-10-${String(d).padStart(2, '0')}`;
  }
}
