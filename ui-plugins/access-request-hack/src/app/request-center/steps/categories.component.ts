import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { FlowService } from '../flow.service';
import { IconComponent } from '../icon.component';
import { ArcEnterDirective, ArcCountDirective, TooltipDirective } from '../arc.directives';
import { CATEGORIES } from '../data/mock-data';

/** L1 — top-level derived categories that rain down and settle with a wiggle. */
@Component({
  selector: 'arc-categories',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ArcEnterDirective, ArcCountDirective, TooltipDirective],
  template: `
    <div class="cats">
      <header class="lead step-head">
        <h1 class="step-title" [arcEnter]="0" arcEnterFrom="scale">What kind of access?</h1>
        <p class="step-sub" [arcEnter]="0" arcEnterFrom="scale">Pick a category to start browsing.</p>
      </header>

      <div class="grid">
        @for (cat of categories; track cat.id; let i = $index) {
          <button class="tile cat" type="button"
                  data-tile data-exit="up" [arcEnter]="i + 1"
                  [attr.data-accent]="cat.accent"
                  (click)="flow.pickCategory(cat.id)">
            <span class="cat-top">
              <span class="badge" [attr.data-accent]="cat.accent"><arc-icon [name]="cat.icon" [size]="30" data-jiggle /></span>
              <span class="hint" [arcTip]="cat.honest" tabindex="0" role="note"
                    [attr.aria-label]="cat.honest" (click)="$event.stopPropagation()">?</span>
            </span>
            <span class="cat-name">{{ cat.label }}</span>
            <span class="cat-tag">{{ cat.tagline }}</span>
            <span class="stats">
              <span class="stat"><b [arcCount]="cat.itemCount"></b><small>items</small></span>
              <span class="dot"></span>
              <span class="stat"><b [arcCount]="cat.sourceCount"></b><small>sources</small></span>
            </span>
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    .cats{display:flex;flex-direction:column;gap:2rem;align-items:center}
    .lead{text-align:center}
    .grid{display:grid;grid-template-columns:repeat(4,minmax(200px,250px));gap:1.4rem}
    @media (max-width:1180px){.grid{grid-template-columns:repeat(2,minmax(220px,300px))}}
    .cat{display:flex;flex-direction:column;align-items:flex-start;gap:.5rem;
      padding:1.5rem 1.4rem 1.3rem;min-height:236px;text-align:left}
    .cat-top{display:flex;width:100%;justify-content:space-between;align-items:center;margin-bottom:.4rem}
    .badge{display:grid;place-items:center;width:62px;height:62px;border-radius:20px;color:#fff}
    .badge[data-accent=terracotta]{background:linear-gradient(150deg,var(--arc-terracotta),var(--arc-terracotta-deep))}
    .badge[data-accent=ochre]{background:linear-gradient(150deg,var(--arc-ochre),var(--arc-ochre-deep))}
    .badge[data-accent=sage]{background:linear-gradient(150deg,var(--arc-sage),var(--arc-olive))}
    .badge[data-accent=clay]{background:linear-gradient(150deg,var(--arc-clay),var(--arc-clay-deep))}
    .hint{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:.8rem;
      font-weight:800;color:var(--arc-muted);background:var(--arc-bg);cursor:help}
    .cat-name{font-size:1.28rem;font-weight:800;color:var(--arc-ink)}
    .cat-tag{color:var(--arc-muted);font-size:.9rem;line-height:1.25;flex:1}
    .stats{display:flex;align-items:center;gap:.7rem;margin-top:.6rem}
    .stat{display:flex;align-items:baseline;gap:.3rem}
    .stat b{font-size:1.35rem;font-weight:800;color:var(--arc-ink)}
    .stat small{color:var(--arc-muted);font-size:.78rem}
    .dot{width:5px;height:5px;border-radius:50%;background:var(--arc-line)}
  `,
})
export class CategoriesComponent {
  protected readonly flow = inject(FlowService);
  protected readonly categories = CATEGORIES;
}
