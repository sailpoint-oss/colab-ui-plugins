import { Injectable, computed, signal } from '@angular/core';
import {
  CATEGORY_BY_ID, SOURCE_BY_ID, type Category, type RequestItem, type Source, type Person,
} from './data/mock-data';

export type StepId = 'who' | 'categories' | 'sources' | 'items' | 'success';
export type RequestFor = 'self' | 'others';

export interface Crumb {
  label: string;
  step: StepId;
}

/** A requested item plus its per-item request options. */
export interface CartEntry {
  item: RequestItem;
  comment: string;
  startDate: string | null;
  endDate: string | null;
}

/** Single source of truth for the drill-down + cart. Pure signals, no router. */
@Injectable({ providedIn: 'root' })
export class FlowService {
  readonly step = signal<StepId>('who');
  readonly requestFor = signal<RequestFor | null>(null);
  readonly people = signal<Person[]>([]);
  readonly categoryId = signal<string | null>(null);
  readonly sourceId = signal<string | null>(null);
  /** The item shown in the detail drawer (null = drawer closed). */
  readonly activeItem = signal<RequestItem | null>(null);
  /** Whether the cart review panel is open. */
  readonly cartOpen = signal(false);

  readonly cart = signal<CartEntry[]>([]);

  readonly category = computed<Category | null>(() =>
    this.categoryId() ? CATEGORY_BY_ID.get(this.categoryId()!) ?? null : null);
  readonly source = computed<Source | null>(() =>
    this.sourceId() ? SOURCE_BY_ID.get(this.sourceId()!) ?? null : null);

  /** Roles are cross-source, so the source drill is skipped for them. */
  readonly skipsSource = computed(() => this.categoryId() === 'roles');

  readonly crumbs = computed<Crumb[]>(() => {
    const out: Crumb[] = [];
    if (this.requestFor() === 'self') {
      out.push({ label: 'For myself', step: 'categories' });
    } else if (this.requestFor() === 'others') {
      const n = this.people().length;
      const label = n === 1 ? this.people()[0].name : `For ${n} ${n === 1 ? 'person' : 'people'}`;
      out.push({ label, step: 'categories' });
    }
    const cat = this.category();
    if (cat) out.push({ label: cat.label, step: this.skipsSource() ? 'items' : 'sources' });
    const src = this.source();
    if (src && !this.skipsSource()) out.push({ label: src.name, step: 'items' });
    return out;
  });

  readonly cartCount = computed(() => this.cart().length);

  /**
   * Step transitions are gated so the stage can play an exit animation before
   * the DOM swaps. Callers stash a commit thunk and bump `navToken`; the stage
   * observes the token, animates the outgoing tiles, then calls `commitNav()`.
   */
  readonly navToken = signal(0);
  private nextCommit: (() => void) | null = null;
  private req(commit: () => void): void {
    this.nextCommit = commit;
    this.navToken.update((n) => n + 1);
  }
  /** Called by the stage once the exit animation has finished. */
  commitNav(): void {
    const c = this.nextCommit;
    this.nextCommit = null;
    c?.();
  }

  // --- navigation ---------------------------------------------------------
  pickWho(who: RequestFor): void {
    this.req(() => {
      this.requestFor.set(who);
      this.step.set('categories');
    });
  }

  /** Commit the "for others" selection and advance to categories. */
  pickPeople(people: Person[]): void {
    this.req(() => {
      this.requestFor.set('others');
      this.people.set(people);
      this.step.set('categories');
    });
  }

  pickCategory(id: string): void {
    this.req(() => {
      this.categoryId.set(id);
      this.sourceId.set(null);
      this.step.set(this.skipsSource() ? 'items' : 'sources');
    });
  }

  pickSource(id: string): void {
    this.req(() => {
      this.sourceId.set(id);
      this.step.set('items');
    });
  }

  openItem(item: RequestItem): void {
    this.activeItem.set(item);
  }
  closeItem(): void {
    this.activeItem.set(null);
  }

  inCart(item: RequestItem): boolean {
    return this.cart().some((e) => e.item.id === item.id);
  }
  /** Add (or update) an item in the cart with its request options. */
  addToCart(item: RequestItem, opts?: Partial<Omit<CartEntry, 'item'>>): void {
    const entry: CartEntry = {
      item,
      comment: opts?.comment ?? '',
      startDate: opts?.startDate ?? null,
      endDate: opts?.endDate ?? null,
    };
    this.cart.update((c) =>
      c.some((e) => e.item.id === item.id)
        ? c.map((e) => (e.item.id === item.id ? entry : e))
        : [...c, entry]);
  }
  toggleCart(item: RequestItem): void {
    if (this.inCart(item)) this.removeFromCart(item.id);
    else this.addToCart(item);
  }
  removeFromCart(id: string): void {
    this.cart.update((c) => c.filter((e) => e.item.id !== id));
  }
  openCart(): void { if (this.cartCount() > 0) this.cartOpen.set(true); }
  closeCart(): void { this.cartOpen.set(false); }

  goTo(step: StepId): void {
    // Clicking the crumb for the view you're already on is a no-op — otherwise
    // the current tiles would animate out with nothing to replace them.
    if (step === this.step()) { this.activeItem.set(null); return; }
    this.activeItem.set(null);
    this.req(() => {
      // Reset selections that live below the target step so breadcrumbs collapse
      // and the vine retracts as you climb back up.
      if (step === 'who') { this.requestFor.set(null); this.people.set([]); this.categoryId.set(null); this.sourceId.set(null); }
      if (step === 'categories') { this.categoryId.set(null); this.sourceId.set(null); }
      if (step === 'sources') { this.sourceId.set(null); }
      this.step.set(step);
    });
  }

  submit(): void {
    this.activeItem.set(null);
    this.cartOpen.set(false);
    this.req(() => this.step.set('success'));
  }

  startOver(): void {
    this.activeItem.set(null);
    this.cartOpen.set(false);
    this.req(() => {
      this.requestFor.set(null);
      this.people.set([]);
      this.categoryId.set(null);
      this.sourceId.set(null);
      this.cart.set([]);
      this.step.set('who');
    });
  }
}
