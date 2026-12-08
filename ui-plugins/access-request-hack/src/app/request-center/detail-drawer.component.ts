import {
  Component, ChangeDetectionStrategy, inject, input, signal, ElementRef, afterNextRender,
} from '@angular/core';
import { FlowService } from './flow.service';
import { IconComponent } from './icon.component';
import { RiskGaugeComponent } from './risk-gauge.component';
import { CalendarComponent } from './calendar.component';
import { ArcEnterDirective } from './arc.directives';
import { flyToCart, SPRINGS, allDone } from './motion';
import { SOURCE_BY_ID, RISK_LABEL, type RequestItem, type RiskBand } from './data/mock-data';

const RISK_HEX: Record<RiskBand, string> = { low: '#7f9350', elevated: '#e0a63c', critical: '#c1472f' };
const TYPE_LABEL: Record<string, string> = {
  ROLE: 'Role', ACCESS_PROFILE: 'Access Profile', ENTITLEMENT: 'Entitlement',
};

/** L4 — spring-in detail drawer: risk gauge, factor breakdown, and request form. */
@Component({
  selector: 'arc-detail-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, RiskGaugeComponent, CalendarComponent, ArcEnterDirective],
  template: `
    <div #scrim class="scrim" (click)="close()"></div>
    <aside #panel class="panel" role="dialog" aria-modal="true" [style.--risk]="riskHex(item().riskBand)">
      <button class="x" type="button" (click)="close()" aria-label="Close"><arc-icon name="close" [size]="20" /></button>

      <header class="head">
        <span class="type">{{ typeLabel(item().type) }}</span>
        <h2>{{ item().name }}</h2>
        <p class="src">{{ sourceName(item()) }}</p>
        @if (item().tags.length) {
          <div class="tags">
            @for (t of item().tags; track t.key) { <span class="tag">{{ t.key }}</span> }
          </div>
        }
      </header>

      <section class="risk">
        <arc-risk-gauge [score]="item().riskScore" [band]="item().riskBand" />
        <div class="factors">
          <h3>{{ riskLabel(item().riskBand) }} — why</h3>
          @for (f of item().riskFactors; track f.label; let i = $index) {
            <div class="factor" [style.--i]="i">
              <div class="frow"><span>{{ f.label }}</span><b>+{{ f.points }}</b></div>
              <div class="track"><span class="fill" [style.width.%]="barsIn() ? width(f.points) : 0"></span></div>
            </div>
          }
        </div>
      </section>

      @if (item().children.length) {
        <section class="included">
          <h3>What's included</h3>
          @for (c of item().children; track c.name; let i = $index) {
            <div class="child" [arcEnter]="i" [arcEnterStagger]="45" arcEnterFrom="top">
              <span class="cdot" [attr.data-priv]="c.privilege"></span>
              <span class="cname">{{ c.name }}</span>
              <span class="cpriv">{{ c.privilege }}</span>
            </div>
          }
        </section>
      }

      @if (item().status === 'AVAILABLE') {
        <section class="form">
          <h3>Request details</h3>

          <label class="field">
            <textarea [value]="comment()" (input)="comment.set($any($event.target).value)"
                      placeholder=" " rows="3"></textarea>
            <span class="flabel">Add a justification (optional)</span>
          </label>

          <div class="opt">
            <div class="opt-row">
              <span class="opt-label"><arc-icon name="calendar" [size]="17" /> Start date</span>
              <button class="toggle" type="button" [class.on]="startOn()" (click)="flip('start')"><span class="knob"></span></button>
            </div>
            @if (startOn()) {
              <div class="datewrap" [arcEnter]="0" arcEnterFrom="top">
                <button class="datefield" type="button" (click)="openCal.set(openCal() === 'start' ? null : 'start')">
                  {{ startDate() ?? 'Pick a start date' }}
                </button>
                @if (openCal() === 'start') {
                  <div #calStart class="pop"><arc-calendar [selected]="startDate()" (picked)="setStart($event)" /></div>
                }
              </div>
            }

            <div class="opt-row">
              <span class="opt-label"><arc-icon name="clock" [size]="17" /> End date</span>
              <button class="toggle" type="button" [class.on]="endOn()" (click)="flip('end')"><span class="knob"></span></button>
            </div>
            @if (endOn()) {
              <div class="datewrap" [arcEnter]="0" arcEnterFrom="top">
                <button class="datefield" type="button" (click)="openCal.set(openCal() === 'end' ? null : 'end')">
                  {{ endDate() ?? 'Pick an end date' }}
                </button>
                @if (openCal() === 'end') {
                  <div #calEnd class="pop"><arc-calendar [selected]="endDate()" (picked)="setEnd($event)" /></div>
                }
              </div>
            }
          </div>
        </section>

        <footer class="actions">
          <button #addBtn class="primary" type="button" (click)="add($event)">
            <arc-icon [name]="flow.inCart(item()) ? 'check' : 'cart'" [size]="18" />
            {{ flow.inCart(item()) ? 'Update request' : 'Add to request' }}
          </button>
        </footer>
      } @else {
        <div class="owned-note">
          <arc-icon [name]="item().status === 'OWNED' ? 'check' : 'clock'" [size]="18" />
          {{ item().status === 'OWNED' ? 'You already have this access.' : 'A request for this is already pending.' }}
        </div>
      }
    </aside>
  `,
  styleUrl: './detail-drawer.component.scss',
})
export class DetailDrawerComponent {
  readonly item = input.required<RequestItem>();
  protected readonly flow = inject(FlowService);
  private readonly hostEl = inject(ElementRef).nativeElement as HTMLElement;

  protected readonly comment = signal('');
  protected readonly startOn = signal(false);
  protected readonly endOn = signal(false);
  protected readonly startDate = signal<string | null>(null);
  protected readonly endDate = signal<string | null>(null);
  protected readonly openCal = signal<'start' | 'end' | null>(null);
  protected readonly barsIn = signal(false);

  constructor() {
    afterNextRender(() => {
      const scrim = this.hostEl.querySelector('.scrim') as HTMLElement;
      const panel = this.hostEl.querySelector('.panel') as HTMLElement;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce) {
        scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, fill: 'both' });
        panel.animate(
          [{ transform: 'translateX(102%)' }, { transform: 'translateX(0)' }],
          { duration: SPRINGS.snappy.duration, easing: SPRINGS.snappy.easing, fill: 'both' },
        );
      }
      setTimeout(() => this.barsIn.set(true), 260);
    });
  }

  protected width(points: number): number { return Math.min(100, (points / 50) * 100); }
  protected riskHex(b: RiskBand): string { return RISK_HEX[b]; }
  protected riskLabel(b: RiskBand): string { return RISK_LABEL[b]; }
  protected typeLabel(t: string): string { return TYPE_LABEL[t] ?? t; }
  protected sourceName(it: RequestItem): string { return SOURCE_BY_ID.get(it.sourceId)?.name ?? ''; }

  protected flip(which: 'start' | 'end'): void {
    if (which === 'start') {
      this.startOn.update((v) => !v);
      if (!this.startOn()) { this.startDate.set(null); if (this.openCal() === 'start') this.openCal.set(null); }
    } else {
      this.endOn.update((v) => !v);
      if (!this.endOn()) { this.endDate.set(null); if (this.openCal() === 'end') this.openCal.set(null); }
    }
  }
  protected setStart(d: string): void { this.startDate.set(d); this.openCal.set(null); }
  protected setEnd(d: string): void { this.endDate.set(d); this.openCal.set(null); }

  protected add(ev: Event): void {
    const it = this.item();
    this.flow.addToCart(it, { comment: this.comment(), startDate: this.startDate(), endDate: this.endDate() });
    flyToCart(ev.currentTarget as HTMLElement, RISK_HEX[it.riskBand]);
    void this.close();
  }

  protected async close(): Promise<void> {
    const scrim = this.hostEl.querySelector('.scrim') as HTMLElement;
    const panel = this.hostEl.querySelector('.panel') as HTMLElement;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await allDone([
        scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'both' }),
        panel.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(104%)' }],
          { duration: 300, easing: 'cubic-bezier(.5,0,.85,.3)', fill: 'both' }),
      ]);
    }
    this.flow.closeItem();
  }
}
