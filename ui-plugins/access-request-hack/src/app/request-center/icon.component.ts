import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { ICON_PATHS } from './icons';

/** Renders a stroke icon from the inline set. `name` must exist in ICON_PATHS. */
@Component({
  selector: 'arc-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
      [attr.width]="size()" [attr.height]="size()"
      stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"
      [innerHTML]="markup()"></svg>`,
  styles: `:host{display:inline-flex;line-height:0}`,
})
export class IconComponent {
  private readonly sanitizer = inject(DomSanitizer);
  readonly name = input.required<string>();
  readonly size = input<number>(24);
  readonly markup = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(ICON_PATHS[this.name()] ?? ''));
}
