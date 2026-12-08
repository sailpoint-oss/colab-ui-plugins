import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { FlowService } from '../flow.service';
import { IconComponent } from '../icon.component';
import { ArcEnterDirective, ArcCountDirective } from '../arc.directives';
import { sourceGroups } from '../data/mock-data';

/** L2 — the sources within a category (apps / infra). Roles skip this level. */
@Component({
  selector: 'arc-sources',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ArcEnterDirective, ArcCountDirective],
  template: `
    <div class="sources">
      <header class="lead step-head">
        <h1 class="step-title" [arcEnter]="0" arcEnterFrom="scale">Pick a source</h1>
        <p class="step-sub" [arcEnter]="0" arcEnterFrom="scale">
          {{ flow.category()?.label }} lives across these {{ groups().length }} sources.
        </p>
      </header>

      <div class="grid">
        @for (g of groups(); track g.source.id; let i = $index) {
          <button class="tile src" type="button" data-tile data-exit="up" [arcEnter]="i + 1"
                  (click)="flow.pickSource(g.source.id)">
            <span class="ico" [attr.data-kind]="g.source.kind">
              <arc-icon [name]="g.source.icon" [size]="26" data-jiggle />
            </span>
            <span class="body">
              <span class="name">{{ g.source.name }}</span>
              <span class="meta">{{ g.source.connector }} · {{ g.source.kind === 'infra' ? 'Infrastructure' : 'Application' }}</span>
            </span>
            <span class="count"><b [arcCount]="g.items.length"></b><small>items</small></span>
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    .sources{display:flex;flex-direction:column;gap:2rem;align-items:center;width:100%}
    .lead{text-align:center}
    .grid{display:grid;grid-template-columns:repeat(3,minmax(240px,300px));gap:1.2rem}
    @media (max-width:1100px){.grid{grid-template-columns:repeat(2,minmax(240px,320px))}}
    .src{display:flex;align-items:center;gap:1rem;padding:1.2rem 1.3rem;text-align:left}
    .ico{display:grid;place-items:center;width:54px;height:54px;border-radius:16px;color:#fff;flex-shrink:0;
      background:linear-gradient(150deg,var(--arc-ochre),var(--arc-ochre-deep))}
    .ico[data-kind=infra]{background:linear-gradient(150deg,var(--arc-sage),var(--arc-olive))}
    .body{display:flex;flex-direction:column;flex:1;min-width:0}
    .name{font-weight:800;font-size:1.12rem;color:var(--arc-ink)}
    .meta{font-size:.82rem;color:var(--arc-muted)}
    .count{display:flex;flex-direction:column;align-items:center}
    .count b{font-size:1.3rem;font-weight:800;color:var(--arc-ink)}
    .count small{font-size:.72rem;color:var(--arc-muted)}
  `,
})
export class SourcesComponent {
  protected readonly flow = inject(FlowService);
  protected readonly groups = computed(() => {
    const cat = this.flow.category();
    return cat ? sourceGroups(cat) : [];
  });
}
