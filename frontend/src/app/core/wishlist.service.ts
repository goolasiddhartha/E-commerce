import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';
import { Product } from './models';

/** Products the signed-in customer saved for later. Hearts update instantly and sync to the API. */
@Injectable({ providedIn: 'root' })
export class WishlistService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private toast = inject(ToastService);

  private readonly _ids = signal<ReadonlySet<string>>(new Set());
  readonly ids = this._ids.asReadonly();
  readonly count = computed(() => this._ids().size);

  constructor() {
    effect(() => {
      const customer = this.auth.isLoggedIn() && this.auth.role() !== 'delivery';
      untracked(() => (customer ? this.refresh() : this._ids.set(new Set())));
    });
  }

  has(id: string) {
    return this._ids().has(id);
  }

  list() {
    return this.http.get<{ items: Product[] }>('/api/wishlist');
  }

  async refresh() {
    try {
      const { items } = await firstValueFrom(this.list());
      this._ids.set(new Set(items.map((p) => p._id)));
    } catch {
      /* not fatal: hearts simply start empty */
    }
  }

  async toggle(product: Pick<Product, '_id' | 'name'>, quiet = false) {
    const saved = this.has(product._id);
    const next = new Set(this._ids());
    if (saved) next.delete(product._id);
    else next.add(product._id);
    this._ids.set(next); // optimistic
    try {
      const req = saved
        ? this.http.delete<{ ids: string[] }>(`/api/wishlist/${product._id}`)
        : this.http.post<{ ids: string[] }>(`/api/wishlist/${product._id}`, {});
      const { ids } = await firstValueFrom(req);
      this._ids.set(new Set(ids));
      if (!quiet) this.toast.success(saved ? `Removed ${product.name} from your wishlist` : `Saved ${product.name} to your wishlist`);
    } catch (e) {
      this._ids.set(new Set(saved ? [...next, product._id] : [...next].filter((i) => i !== product._id)));
      this.toast.error(e);
    }
  }
}
