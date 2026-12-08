import {
  Component, ChangeDetectionStrategy, inject, signal, output, ElementRef, viewChild, HostListener,
} from '@angular/core';
import { IconComponent } from '../icon.component';
import { ArcEnterDirective } from '../arc.directives';
import { PEOPLE, initials, type Person } from '../data/mock-data';
import { SPRINGS } from '../motion';

/**
 * Fake — but fully animated — multi-select identity picker for "request for
 * others". Field springs in, the dropdown swings open with staggered rows,
 * selections pop in as chips. Emits the chosen people on continue.
 */
@Component({
  selector: 'arc-people-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ArcEnterDirective],
  template: `
    <div class="picker">
      <header class="step-head">
        <h1 class="step-title" [arcEnter]="0" arcEnterFrom="scale">Who do you need access for?</h1>
        <p class="step-sub" [arcEnter]="0" arcEnterFrom="scale">Pick one or more people from your org.</p>
      </header>

      <div class="field-wrap" data-tile data-exit="up" [arcEnter]="1">
        <button class="field" type="button" [class.open]="open()" (click)="toggle()">
          @if (selected().length === 0) {
            <span class="placeholder">Search people…</span>
          } @else {
            <span class="chips">
              @for (p of selected(); track p.id) {
                <span class="chip" [arcEnter]="$index" arcEnterFrom="scale" [arcEnterStagger]="40"
                      [attr.data-accent]="p.accent">
                  <span class="chip-av">{{ ini(p) }}</span>{{ p.name }}
                  <span class="chip-x" (click)="remove(p, $event)"><arc-icon name="close" [size]="13" /></span>
                </span>
              }
            </span>
          }
          <span class="caret" [class.up]="open()"><arc-icon name="chevron" [size]="18" /></span>
        </button>

        @if (open()) {
          <div #panel class="panel">
            @for (p of people; track p.id; let i = $index) {
              <button class="row" type="button" [class.on]="isSelected(p)"
                      [arcEnter]="i" [arcEnterStagger]="34" arcEnterFrom="top" (click)="pick(p)">
                <span class="av" [attr.data-accent]="p.accent">{{ ini(p) }}</span>
                <span class="who">
                  <span class="nm">{{ p.name }}</span>
                  <span class="mt">{{ p.title }} · {{ p.dept }}</span>
                </span>
                <span class="tick"><arc-icon name="check" [size]="15" /></span>
              </button>
            }
          </div>
        }
      </div>

      <button class="continue" type="button" data-tile data-exit="up" [arcEnter]="2"
              [disabled]="selected().length === 0" (click)="confirm()">
        Continue
        @if (selected().length > 0) { <b>with {{ selected().length }}</b> }
        <arc-icon name="chevron" [size]="18" />
      </button>
    </div>
  `,
  styleUrl: './people-picker.component.scss',
})
export class PeoplePickerComponent {
  protected readonly people = PEOPLE;
  protected readonly open = signal(false);
  protected readonly selected = signal<Person[]>([]);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly hostEl = inject(ElementRef).nativeElement as HTMLElement;

  readonly continued = output<Person[]>();

  /** Close the dropdown when clicking anywhere outside the field. */
  @HostListener('document:click', ['$event'])
  protected onDocClick(ev: MouseEvent): void {
    if (!this.open()) return;
    const wrap = this.hostEl.querySelector('.field-wrap');
    if (wrap && !wrap.contains(ev.target as Node)) this.open.set(false);
  }

  protected ini(p: Person): string { return initials(p.name); }
  protected isSelected(p: Person): boolean { return this.selected().some((s) => s.id === p.id); }

  protected toggle(): void {
    this.open.update((o) => !o);
    if (this.open()) {
      queueMicrotask(() => this.springPanel());
    }
  }

  private springPanel(): void {
    const el = this.panel()?.nativeElement;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const s = SPRINGS.gentle;
    el.animate(
      [
        { opacity: 0, transform: 'scaleY(.6) translateY(-10px)' },
        { opacity: 1, transform: 'scaleY(1) translateY(0)' },
      ],
      { duration: s.duration, easing: s.easing, fill: 'both' },
    );
  }

  protected pick(p: Person): void {
    this.selected.update((sel) =>
      sel.some((s) => s.id === p.id) ? sel.filter((s) => s.id !== p.id) : [...sel, p]);
  }
  protected remove(p: Person, ev: Event): void {
    ev.stopPropagation();
    this.selected.update((sel) => sel.filter((s) => s.id !== p.id));
  }

  protected confirm(): void {
    if (this.selected().length) this.continued.emit(this.selected());
  }
}
