import { Component, inject, signal, effect, input, untracked } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { CatalogService } from '../core/catalog.service';
import { ToastService } from '../core/toast.service';
import { Product } from '../core/models';
import { Pager } from '../shared/pager';

@Component({
  selector: 'app-admin-products',
  imports: [CurrencyPipe, FormsModule, RouterLink, Pager],
  template: `
    <div class="page-head">
      <h1>Products</h1>
      <a routerLink="/admin/products/new" class="btn">+ New product</a>
    </div>

    <form class="row mb" (ngSubmit)="search()">
      <input class="input grow" type="search" name="q" [(ngModel)]="q" placeholder="Search by name or brand" />
      <button class="btn btn-outline" type="submit">Search</button>
    </form>

    @if (products.value(); as r) {
      <div class="table-wrap" [class.dim]="products.isLoading()">
        <table class="table">
          <thead>
            <tr><th></th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th class="right">Actions</th></tr>
          </thead>
          <tbody>
            @for (p of r.items; track p._id) {
              <tr>
                <td>@if (p.images[0]) { <img class="thumb" [src]="p.images[0]" alt="" /> }</td>
                <td>
                  <a [routerLink]="['/admin/products', p._id]"><strong>{{ p.name }}</strong></a>
                  <div class="muted small">{{ p.brand }} @if (p.featured) { · <span class="badge shipped">Featured</span> }</div>
                </td>
                <td>{{ p.category.name }}</td>
                <td>{{ p.price | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
                <td>
                  <span [class.low]="p.countInStock <= 5">{{ p.countInStock }}</span>
                </td>
                <td>
                  <button class="badge toggle" [class.success]="p.isActive" (click)="toggleActive(p)" [title]="p.isActive ? 'Click to hide' : 'Click to publish'">
                    {{ p.isActive ? 'Active' : 'Hidden' }}
                  </button>
                </td>
                <td class="right nowrap">
                  <a [routerLink]="['/product', p.slug]" class="btn btn-ghost btn-sm">View</a>
                  <a [routerLink]="['/admin/products', p._id]" class="btn btn-outline btn-sm">Edit</a>
                  <button class="btn btn-ghost btn-sm del" (click)="remove(p)">Delete</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="center muted">No products found.</td></tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager [page]="r.page" [pages]="r.pages" (pageChange)="page.set($event)" />
    } @else if (products.isLoading()) {
      <div class="spinner"></div>
    }
  `,
  styles: `
    .low { color: var(--c-danger); font-weight: 700; }
    .toggle { border: 0; cursor: pointer; }
    .del { color: var(--c-danger); }
    .dim { opacity: 0.6; }
  `,
})
export class AdminProducts {
  private catalog = inject(CatalogService);
  private toast = inject(ToastService);

  readonly qParam = input<string>(undefined, { alias: 'q' });
  protected q = signal('');
  protected page = signal(1);
  private appliedQ = signal('');

  constructor() {
    effect(() => {
      const q = this.qParam() ?? '';
      untracked(() => {
        this.q.set(q);
        this.appliedQ.set(q);
        this.page.set(1);
      });
    });
  }

  protected products = rxResource({
    params: () => ({ q: this.appliedQ(), page: this.page(), limit: 15, all: true, sort: 'name' }),
    stream: ({ params }) => this.catalog.products(params),
  });

  protected search() {
    this.page.set(1);
    this.appliedQ.set(this.q().trim());
  }

  protected async toggleActive(p: Product) {
    try {
      await firstValueFrom(this.catalog.updateProduct(p._id, { isActive: !p.isActive }));
      this.toast.success(`${p.name} is now ${p.isActive ? 'hidden' : 'active'}`);
      this.products.reload();
    } catch (e) {
      this.toast.error(e);
    }
  }

  protected async remove(p: Product) {
    if (!confirm(`Delete "${p.name}"? This cannot be undone. Past orders keep their copy of the item.`)) return;
    try {
      await firstValueFrom(this.catalog.deleteProduct(p._id));
      this.toast.success('Product deleted');
      this.products.reload();
    } catch (e) {
      this.toast.error(e);
    }
  }
}
