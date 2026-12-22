import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pager',
  template: `
    @if (pages() > 1) {
      <nav class="pager" aria-label="Pagination">
        <button class="btn btn-outline btn-sm" [disabled]="page() <= 1" (click)="pageChange.emit(page() - 1)">‹ Prev</button>
        @for (n of numbers(); track n) {
          <button class="btn btn-sm" [class.btn-outline]="n !== page()" (click)="pageChange.emit(n)" [attr.aria-current]="n === page() ? 'page' : null">
            {{ n }}
          </button>
        }
        <button class="btn btn-outline btn-sm" [disabled]="page() >= pages()" (click)="pageChange.emit(page() + 1)">Next ›</button>
      </nav>
    }
  `,
  styles: `.pager { display: flex; gap: 6px; justify-content: center; margin-top: 28px; flex-wrap: wrap; }`,
})
export class Pager {
  readonly page = input(1);
  readonly pages = input(1);
  readonly pageChange = output<number>();

  protected readonly numbers = computed(() => {
    const total = this.pages();
    const start = Math.max(1, Math.min(this.page() - 2, total - 4));
    return Array.from({ length: Math.min(5, total) }, (_, i) => start + i);
  });
}
