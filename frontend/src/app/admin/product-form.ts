import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { CatalogService, ProductInput } from '../core/catalog.service';
import { ToastService, errorMessage } from '../core/toast.service';

@Component({
  selector: 'app-admin-product-form',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="page-head">
      <h1>{{ id() ? 'Edit product' : 'New product' }}</h1>
      <a routerLink="/admin/products" class="btn btn-outline">Cancel</a>
    </div>

    @if (loading()) {
      <div class="spinner"></div>
    } @else {
      <form class="layout" [formGroup]="form" (ngSubmit)="save()">
        <div class="stack">
          <section class="card">
            <h3>Details</h3>
            <div class="field">
              <label for="name">Name</label>
              <input id="name" class="input" formControlName="name" />
              @if (touchedInvalid('name')) { <span class="error">Name is required</span> }
            </div>
            <div class="form-grid">
              <div class="field">
                <label for="brand">Brand</label>
                <input id="brand" class="input" formControlName="brand" />
              </div>
              <div class="field">
                <label for="category">Category</label>
                <select id="category" class="input" formControlName="category">
                  <option value="" disabled>Select a category</option>
                  @for (c of categories(); track c._id) {
                    <option [value]="c._id">{{ c.name }}</option>
                  }
                </select>
                @if (touchedInvalid('category')) { <span class="error">Category is required</span> }
              </div>
            </div>
            <div class="field">
              <label for="description">Description</label>
              <textarea id="description" class="input" rows="6" formControlName="description"></textarea>
              @if (touchedInvalid('description')) { <span class="error">Description is required</span> }
            </div>
          </section>

          <section class="card">
            <h3>Images</h3>
            <div class="images">
              @for (img of images(); track img; let i = $index) {
                <div class="img">
                  <img [src]="img" alt="" />
                  @if (i === 0) { <span class="main-tag">Main</span> }
                  <div class="img-actions">
                    @if (i > 0) { <button type="button" (click)="makeMain(i)" title="Make main image">★</button> }
                    <button type="button" (click)="removeImage(i)" title="Remove">✕</button>
                  </div>
                </div>
              }
              <label class="upload" [class.busy]="uploading()">
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" (change)="upload($event)" hidden />
                {{ uploading() ? 'Uploading…' : '+ Upload image' }}
              </label>
            </div>
            <div class="row mt">
              <input #url class="input grow" placeholder="…or paste an image URL" />
              <button type="button" class="btn btn-outline" (click)="addUrl(url.value); url.value = ''">Add URL</button>
            </div>
            <p class="hint small muted">JPEG, PNG, WEBP or GIF up to 2 MB. Up to 8 images.</p>
          </section>
        </div>

        <aside class="stack">
          <section class="card">
            <h3>Pricing & stock</h3>
            <div class="field">
              <label for="price">Price (₹)</label>
              <input id="price" class="input" type="number" min="0" step="0.01" formControlName="price" />
              @if (touchedInvalid('price')) { <span class="error">Enter a valid price</span> }
            </div>
            <div class="field">
              <label for="compare">Compare-at price (₹)</label>
              <input id="compare" class="input" type="number" min="0" step="0.01" formControlName="compareAtPrice" />
              <span class="hint">Optional original price, shown struck through</span>
            </div>
            <div class="field">
              <label for="stock">Stock quantity</label>
              <input id="stock" class="input" type="number" min="0" step="1" formControlName="countInStock" />
              @if (touchedInvalid('countInStock')) { <span class="error">Enter a whole number ≥ 0</span> }
            </div>
          </section>
          <section class="card">
            <h3>Visibility</h3>
            <label class="checkbox"><input type="checkbox" formControlName="isActive" /> Active (visible in store)</label>
            <label class="checkbox mt"><input type="checkbox" formControlName="featured" /> Featured on home page</label>
          </section>
          @if (error()) { <div class="alert error">{{ error() }}</div> }
          <button class="btn btn-lg btn-block" type="submit" [disabled]="saving()">
            {{ saving() ? 'Saving…' : id() ? 'Save changes' : 'Create product' }}
          </button>
        </aside>
      </form>
    }
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 1fr 320px; gap: 24px; align-items: start; }
    .images { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 12px; }
    .img { position: relative; aspect-ratio: 1; border-radius: 14px; overflow: hidden; border: 1px solid var(--c-border); background: var(--c-photo); }
    .img img { width: 100%; height: 100%; object-fit: contain; }
    .main-tag { position: absolute; top: 6px; left: 6px; background: var(--c-primary); color: #fff; font-size: 0.7rem; padding: 2px 8px; border-radius: 999px; font-weight: 700; }
    .img-actions { position: absolute; top: 6px; right: 6px; display: flex; gap: 4px; }
    .img-actions button { width: 26px; height: 26px; border-radius: 50%; border: 0; background: rgb(var(--ink) / 0.92); cursor: pointer; font-size: 0.8rem; }
    .upload { aspect-ratio: 1; border: 2px dashed var(--c-border); border-radius: 10px; display: grid; place-items: center; color: var(--c-muted); cursor: pointer; font-weight: 600; text-align: center; padding: 8px; }
    .upload:hover { border-color: var(--c-primary); color: var(--c-primary); }
    .upload.busy { pointer-events: none; opacity: 0.6; }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } }
  `,
})
export class AdminProductForm implements OnInit {
  readonly id = input<string>();

  private catalog = inject(CatalogService);
  private toast = inject(ToastService);
  private router = inject(Router);

  protected categories = toSignal(this.catalog.categories(), { initialValue: [] });
  protected images = signal<string[]>([]);
  protected loading = signal(false);
  protected saving = signal(false);
  protected uploading = signal(false);
  protected error = signal('');

  protected form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    brand: [''],
    category: ['', Validators.required],
    description: ['', Validators.required],
    price: [null as number | null, [Validators.required, Validators.min(0)]],
    compareAtPrice: [null as number | null, Validators.min(0)],
    countInStock: [0 as number | null, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    featured: [false],
    isActive: [true],
  });

  async ngOnInit() {
    const id = this.id();
    if (!id) return;
    this.loading.set(true);
    try {
      const p = await firstValueFrom(this.catalog.product(id));
      this.form.patchValue({ ...p, category: p.category._id, compareAtPrice: p.compareAtPrice ?? null });
      this.images.set(p.images);
    } catch (e) {
      this.toast.error(e);
      this.router.navigateByUrl('/admin/products');
    } finally {
      this.loading.set(false);
    }
  }

  protected touchedInvalid(name: string) {
    const c = this.form.get(name);
    return !!c && c.invalid && c.touched;
  }

  protected async upload(event: Event) {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      this.toast.error('Image must be 2 MB or smaller');
      return;
    }
    this.uploading.set(true);
    try {
      const { url } = await firstValueFrom(this.catalog.uploadImage(file));
      this.images.update((imgs) => [...imgs, url].slice(0, 8));
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.uploading.set(false);
    }
  }

  protected addUrl(url: string) {
    const v = url.trim();
    if (!v) return;
    if (!/^(https?:\/\/|\/uploads\/)/.test(v)) {
      this.toast.error('Enter a valid http(s) image URL');
      return;
    }
    this.images.update((imgs) => (imgs.includes(v) ? imgs : [...imgs, v].slice(0, 8)));
  }

  protected removeImage(i: number) {
    this.images.update((imgs) => imgs.filter((_, idx) => idx !== i));
  }

  protected makeMain(i: number) {
    this.images.update((imgs) => [imgs[i], ...imgs.filter((_, idx) => idx !== i)]);
  }

  protected async save() {
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Please fix the highlighted fields');
      return;
    }
    const v = this.form.getRawValue();
    const body: ProductInput = {
      name: v.name!,
      brand: v.brand ?? '',
      category: v.category!,
      description: v.description!,
      price: Number(v.price),
      compareAtPrice: v.compareAtPrice === null || v.compareAtPrice === undefined ? null : Number(v.compareAtPrice),
      countInStock: Number(v.countInStock),
      featured: !!v.featured,
      isActive: !!v.isActive,
      images: this.images(),
    };
    this.saving.set(true);
    try {
      const id = this.id();
      await firstValueFrom(id ? this.catalog.updateProduct(id, body) : this.catalog.createProduct(body));
      this.catalog.categories(true);
      this.toast.success(id ? 'Product updated' : 'Product created');
      this.router.navigateByUrl('/admin/products');
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.saving.set(false);
    }
  }
}
