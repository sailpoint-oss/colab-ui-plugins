import {
  Component, ChangeDetectionStrategy, inject, ElementRef, afterNextRender,
} from '@angular/core';
import { FlowService } from './flow.service';
import { IconComponent } from './icon.component';
import { ArcEnterDirective } from './arc.directives';
import { SPRINGS, allDone } from './motion';
import { SOURCE_BY_ID, type RequestItem } from './data/mock-data';

/** Cart review — the accumulated request, with per-item options, then submit. */
@Component({
  selector: 'arc-cart-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ArcEnterDirective],
  template: `
    <div #scrim class="scrim" (click)="close()"></div>
    <aside #panel class="panel" role="dialog" aria-modal="true">
      <button class="x" type="button" (click)="close()" aria-label="Close"><arc-icon name="close" [size]="20" /></button>
      <header class="head">
        <h2>Your request</h2>
        <p>{{ flow.cartCount() }} {{ flow.cartCount() === 1 ? 'item' : 'items' }}
           @if (flow.requestFor() === 'others') { for {{ forLabel() }} }</p>
      </header>

      <div class="list">
        @for (e of flow.cart(); track e.item.id; let i = $index) {
          <div class="row" [arcEnter]="i" [arcEnterStagger]="50" arcEnterFrom="top"
               [style.--risk]="riskHex(e.item.riskBand)">
            <span class="rdot"></span>
            <span class="rbody">
              <span class="rname">{{ e.item.name }}</span>
              <span class="rmeta">{{ sourceName(e.item) }} · {{ e.item.riskScore }} risk</span>
              @if (e.comment || e.startDate || e.endDate) {
                <span class="ropts">
                  @if (e.startDate) { <span>from {{ e.startDate }}</span> }
                  @if (e.endDate) { <span>until {{ e.endDate }}</span> }
                  @if (e.comment) { <span class="note">“{{ e.comment }}”</span> }
                </span>
              }
            </span>
            <button class="rx" type="button" (click)="flow.removeFromCart(e.item.id)" aria-label="Remove">
              <arc-icon name="close" [size]="16" />
            </button>
          </div>
        }
      </div>

      <footer class="actions">
        <button class="submit" type="button" (click)="submit()">
          Submit request <arc-icon name="chevron" [size]="18" />
        </button>
      </footer>
    </aside>
  `,
  styleUrl: './cart-drawer.component.scss',
})
export class CartDrawerComponent {
  protected readonly flow = inject(FlowService);
  private readonly hostEl = inject(ElementRef).nativeElement as HTMLElement;

  constructor() {
    afterNextRender(() => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const scrim = this.hostEl.querySelector('.scrim') as HTMLElement;
      const panel = this.hostEl.querySelector('.panel') as HTMLElement;
      scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, fill: 'both' });
      panel.animate([{ transform: 'translateX(102%)' }, { transform: 'translateX(0)' }],
        { duration: SPRINGS.snappy.duration, easing: SPRINGS.snappy.easing, fill: 'both' });
    });
  }

  protected riskHex(b: string): string {
    return b === 'low' ? '#7f9350' : b === 'elevated' ? '#e0a63c' : '#c1472f';
  }
  protected sourceName(it: RequestItem): string { return SOURCE_BY_ID.get(it.sourceId)?.name ?? ''; }
  protected forLabel(): string {
    const p = this.flow.people();
    return p.length === 1 ? p[0].name : `${p.length} people`;
  }

  protected async close(): Promise<void> {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const scrim = this.hostEl.querySelector('.scrim') as HTMLElement;
      const panel = this.hostEl.querySelector('.panel') as HTMLElement;
      await allDone([
        scrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }),
        panel.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(104%)' }],
          { duration: 280, easing: 'cubic-bezier(.5,0,.85,.3)', fill: 'both' }),
      ]);
    }
    this.flow.closeCart();
  }

  protected submit(): void { this.flow.submit(); }
}
