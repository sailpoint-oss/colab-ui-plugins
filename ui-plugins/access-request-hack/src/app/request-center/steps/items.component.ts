import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { FlowService } from '../flow.service';
import { IconComponent } from '../icon.component';
import { ArcEnterDirective } from '../arc.directives';
import { flyToCart } from '../motion';
import { SOURCE_BY_ID, RISK_LABEL, type RequestItem, type RiskBand } from '../data/mock-data';

const RISK_VAR: Record<RiskBand, string> = {
  low: 'var(--arc-risk-low)', elevated: 'var(--arc-risk-elevated)', critical: 'var(--arc-risk-critical)',
};
const RISK_HEX: Record<RiskBand, string> = {
  low: '#7f9350', elevated: '#e0a63c', critical: '#c1472f',
};
const TYPE_LABEL: Record<string, string> = {
  ROLE: 'Role', ACCESS_PROFILE: 'Access Profile', ENTITLEMENT: 'Entitlement',
};

/** L3 — the requestable items, colour-coded by risk, with add-to-cart. */
@Component({
  selector: 'arc-items',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ArcEnterDirective],
  template: `
    <div class="items">
      <header class="lead step-head">
        <h1 class="step-title" [arcEnter]="0" arcEnterFrom="scale">{{ title() }}</h1>
        <p class="step-sub" [arcEnter]="0" arcEnterFrom="scale">
          {{ items().length }} available · tap a card for details &amp; risk
        </p>
      </header>

      <div class="grid">
        @for (it of items(); track it.id; let i = $index) {
          <button class="tile card" type="button" data-tile data-exit="up" [arcEnter]="i + 1"
                  [style.--risk]="riskVar(it.riskBand)" (click)="flow.openItem(it)">
            <span class="stripe"></span>
            <span class="top">
              <span class="type">{{ typeLabel(it.type) }}</span>
              <span class="badges">
                @if (it.recommended) { <span class="pin rec" title="Recommended for you"><arc-icon name="sparkle" [size]="13" /></span> }
                @if (it.status === 'OWNED') { <span class="pin owned"><arc-icon name="check" [size]="13" /> Owned</span> }
                @if (it.status === 'PENDING') { <span class="pin pend"><arc-icon name="clock" [size]="13" /> Pending</span> }
              </span>
            </span>
            <span class="name">{{ it.name }}</span>
            <span class="src">{{ sourceName(it) }}</span>
            <span class="desc">{{ it.description }}</span>
            <span class="foot">
              <span class="risk"><span class="dot"></span>{{ riskLabel(it.riskBand) }} · {{ it.riskScore }}</span>
              @if (it.status === 'AVAILABLE') {
                <span class="add" role="button" tabindex="0"
                      [class.in]="flow.inCart(it)" (click)="add(it, $event)">
                  <arc-icon [name]="flow.inCart(it) ? 'check' : 'plus'" [size]="16" />
                  {{ flow.inCart(it) ? 'Added' : 'Add' }}
                </span>
              }
            </span>
          </button>
        }
      </div>
    </div>
  `,
  styleUrl: './items.component.scss',
})
export class ItemsComponent {
  protected readonly flow = inject(FlowService);

  protected readonly items = computed<RequestItem[]>(() => {
    const cat = this.flow.category();
    if (!cat) return [];
    if (this.flow.skipsSource()) return cat.items;
    const sid = this.flow.sourceId();
    return cat.items.filter((i) => i.sourceId === sid);
  });

  protected readonly title = computed(() => {
    const src = this.flow.source();
    return src ? src.name : this.flow.category()?.label ?? 'Items';
  });

  protected riskVar(b: RiskBand): string { return RISK_VAR[b]; }
  protected riskLabel(b: RiskBand): string { return RISK_LABEL[b]; }
  protected typeLabel(t: string): string { return TYPE_LABEL[t] ?? t; }
  protected sourceName(it: RequestItem): string { return SOURCE_BY_ID.get(it.sourceId)?.name ?? ''; }

  protected add(it: RequestItem, ev: Event): void {
    ev.stopPropagation();
    const already = this.flow.inCart(it);
    this.flow.toggleCart(it);
    if (!already) flyToCart(ev.currentTarget as HTMLElement, RISK_HEX[it.riskBand]);
  }
}
