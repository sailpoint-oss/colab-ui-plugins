import {
  Component, ChangeDetectionStrategy, inject, signal, ElementRef,
} from '@angular/core';
import { FlowService } from '../flow.service';
import { IconComponent } from '../icon.component';
import { ArcEnterDirective } from '../arc.directives';
import { PeoplePickerComponent } from './people-picker.component';
import { exitWithGrid, allDone } from '../motion';
import type { Person } from '../data/mock-data';

/** L0 — "Who are you requesting for?" Two tiles; "others" opens the picker. */
@Component({
  selector: 'arc-who',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ArcEnterDirective, PeoplePickerComponent],
  template: `
    @if (mode() === 'choose') {
      <div class="who">
        <header class="step-head">
          <h1 class="step-title" [arcEnter]="0" arcEnterFrom="scale">Who are you requesting for?</h1>
        </header>
        <div class="tiles">
          <button class="tile tile--pick" type="button"
                  data-tile data-exit="left" [arcEnter]="1"
                  (click)="pickSelf()">
            <span class="orb orb--terracotta"><arc-icon name="user" [size]="46" data-jiggle /></span>
            <span class="tile-name">For myself</span>
            <span class="tile-sub">Request access for your own identity</span>
            <span class="go">Choose <arc-icon name="chevron" [size]="18" /></span>
          </button>

          <button class="tile tile--pick" type="button"
                  data-tile data-exit="right" [arcEnter]="2"
                  (click)="pickOthers()">
            <span class="orb orb--sage"><arc-icon name="users" [size]="46" data-jiggle /></span>
            <span class="tile-name">For someone else</span>
            <span class="tile-sub">Request on behalf of your team</span>
            <span class="go">Choose <arc-icon name="chevron" [size]="18" /></span>
          </button>
        </div>
      </div>
    } @else {
      <arc-people-picker (continued)="onPeople($event)" />
    }
  `,
  styles: `
    .who{display:flex;flex-direction:column;align-items:center;gap:2.6rem;padding-top:3vh}
    .tiles{display:grid;grid-template-columns:repeat(2,minmax(280px,340px));gap:2rem}
    .tile--pick{
      display:flex;flex-direction:column;align-items:center;gap:.75rem;
      padding:2.6rem 2rem 1.6rem;min-height:320px;justify-content:center;
    }
    .orb{display:grid;place-items:center;width:104px;height:104px;border-radius:50%;margin-bottom:.4rem;
      color:#fff;transition:transform .2s}
    .orb--terracotta{background:linear-gradient(150deg,var(--arc-terracotta),var(--arc-terracotta-deep))}
    .orb--sage{background:linear-gradient(150deg,var(--arc-sage),var(--arc-olive))}
    .tile-name{font-size:1.5rem;font-weight:800;color:var(--arc-ink)}
    .tile-sub{color:var(--arc-muted);font-size:.98rem}
    .go{margin-top:.8rem;display:inline-flex;align-items:center;gap:.25rem;font-weight:700;
      color:var(--arc-terracotta-deep)}
    .tile--pick:hover .orb{transform:scale(1.06) rotate(-4deg)}
  `,
})
export class WhoComponent {
  protected readonly flow = inject(FlowService);
  private readonly hostEl = inject(ElementRef).nativeElement as HTMLElement;
  protected readonly mode = signal<'choose' | 'people'>('choose');

  protected pickSelf(): void {
    this.flow.pickWho('self');
  }

  /** Fly the two tiles out, then spring the people picker in. */
  protected async pickOthers(): Promise<void> {
    const tiles = [...this.hostEl.querySelectorAll<HTMLElement>('[data-tile]')];
    await allDone(tiles.map((el, i) => exitWithGrid(el, (el.dataset['exit'] as 'left' | 'right') ?? 'up', i)));
    this.mode.set('people');
  }

  protected onPeople(people: Person[]): void {
    this.flow.pickPeople(people);
  }
}
