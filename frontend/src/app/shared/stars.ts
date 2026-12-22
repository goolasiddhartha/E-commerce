import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-stars',
  template: `
    <span class="stars" [attr.aria-label]="rating() + ' out of 5 stars'">
      @for (s of filled(); track $index) {
        <span class="star" [class.on]="s">★</span>
      }
      @if (count() !== null) {
        <span class="count">({{ count() }})</span>
      }
    </span>
  `,
  styles: `
    .stars { display: inline-flex; align-items: center; gap: 1px; font-size: 0.95rem; }
    .star { color: var(--c-star-off); }
    .star.on { color: var(--t-amber); text-shadow: 0 0 8px rgb(251 191 36 / 0.45); }
    .count { color: var(--c-muted); font-size: 0.8rem; margin-left: 6px; }
  `,
})
export class Stars {
  readonly rating = input(0);
  readonly count = input<number | null>(null);
  protected readonly filled = computed(() => [1, 2, 3, 4, 5].map((n) => n <= Math.round(this.rating())));
}
