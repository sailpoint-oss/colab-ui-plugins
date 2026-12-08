import {
  Component, ChangeDetectionStrategy, inject, effect, untracked, viewChild, ElementRef, signal, computed,
} from '@angular/core';
import { FlowService } from './flow.service';
import { IconComponent } from './icon.component';
import { VineComponent } from './vine.component';
import { SceneBackgroundComponent } from './scene/scene-background.component';
import { WhoComponent } from './steps/who.component';
import { CategoriesComponent } from './steps/categories.component';
import { SourcesComponent } from './steps/sources.component';
import { ItemsComponent } from './steps/items.component';
import { SuccessComponent } from './steps/success.component';
import { DetailDrawerComponent } from './detail-drawer.component';
import { CartDrawerComponent } from './cart-drawer.component';
import { exitWithGrid, allDone } from './motion';

/** Root shell: persistent chrome + animated step transitions. */
@Component({
  selector: 'arc-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    IconComponent, VineComponent, SceneBackgroundComponent, WhoComponent, CategoriesComponent,
    SourcesComponent, ItemsComponent, SuccessComponent, DetailDrawerComponent, CartDrawerComponent,
  ],
  template: `
    <arc-scene-bg [progress]="sceneProgress()" />

    <header class="chrome">
      <div class="crumb-col">
        <nav #crumbs class="crumbs" aria-label="Breadcrumb">
          <button class="crumb crumb--home" type="button" (click)="flow.goTo('who')" title="Start over here">
            <arc-icon name="arrowLeft" [size]="16" /> Request Center
          </button>
          @for (c of flow.crumbs(); track c.step; let last = $last) {
            <span class="sep"><arc-icon name="chevron" [size]="14" /></span>
            <button class="crumb" type="button" [class.current]="last" [disabled]="last"
                    (click)="flow.goTo(c.step)">{{ c.label }}</button>
          }
        </nav>
        <arc-vine [target]="vineTarget()" />
      </div>

      <button class="cart-chip" type="button" [class.pulse]="flow.cartCount() > 0"
              [disabled]="flow.cartCount() === 0" (click)="flow.openCart()">
        <arc-icon name="cart" [size]="20" />
        <span>Request</span>
        @if (flow.cartCount() > 0) { <b class="count">{{ flow.cartCount() }}</b> }
      </button>
    </header>

    <main #content class="content">
      @switch (flow.step()) {
        @case ('who') { <arc-who /> }
        @case ('categories') { <arc-categories /> }
        @case ('sources') { <arc-sources /> }
        @case ('items') { <arc-items /> }
        @case ('success') { <arc-success /> }
      }
    </main>

    @if (flow.activeItem(); as it) { <arc-detail-drawer [item]="it" /> }
    @if (flow.cartOpen()) { <arc-cart-drawer /> }
  `,
  styleUrl: './stage.component.scss',
})
export class StageComponent {
  protected readonly flow = inject(FlowService);
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  private readonly crumbs = viewChild<ElementRef<HTMLElement>>('crumbs');
  protected readonly vineTarget = signal(0);

  /** Scene liveliness 0..1: more falling leaves with each selection, fullest once items are in the cart. */
  protected readonly sceneProgress = computed(() => {
    const rank = ({ who: 0, categories: 1, sources: 2, items: 3, success: 3 } as const)[this.flow.step()] ?? 0;
    let g = 0.08 + rank * 0.14; // who .08 · categories .22 · sources .36 · items .5
    const c = this.flow.cartCount();
    if (c > 0) g = Math.max(g, 0.78 + (Math.min(c, 8) / 8) * 0.22);
    return Math.min(1, g);
  });

  constructor() {
    // Observe navigation requests; animate the outgoing tiles, then commit.
    effect(() => {
      const token = this.flow.navToken();
      if (token === 0) return; // initial render — nothing to exit
      untracked(() => void this.runExit());
    });

    // Grow the vine to the right edge of the last breadcrumb whenever it changes.
    effect(() => {
      this.flow.crumbs();
      const el = this.crumbs()?.nativeElement;
      if (!el) return;
      untracked(() =>
        requestAnimationFrame(() => {
          const last = el.lastElementChild as HTMLElement | null;
          if (!last) return;
          const width = last.getBoundingClientRect().right - el.getBoundingClientRect().left;
          this.vineTarget.set(Math.round(width));
        }),
      );
    });
  }

  private async runExit(): Promise<void> {
    const host = this.content().nativeElement;
    const tiles = [...host.querySelectorAll<HTMLElement>('[data-tile]')];
    if (tiles.length) {
      const anims = tiles.map((el, i) =>
        exitWithGrid(el, (el.dataset['exit'] as 'left' | 'right' | 'up') ?? 'up', i));
      await allDone(anims);
    }
    this.flow.commitNav();
  }
}
