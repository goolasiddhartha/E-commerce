import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { CatalogService } from '../core/catalog.service';
import { ToastService } from '../core/toast.service';
import { Category } from '../core/models';

@Component({
  selector: 'app-admin-categories',
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-head"><h1>Categories</h1></div>

    <div class="layout">
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th></th><th>Name</th><th>Description</th><th>Products</th><th class="right">Actions</th></tr></thead>
          <tbody>
            @for (c of categories.value(); track c._id) {
              <tr [class.editing]="editing()?._id === c._id">
                <td>@if (c.image) { <img class="thumb" [src]="c.image" alt="" /> }</td>
                <td><strong>{{ c.name }}</strong><div class="muted small">/{{ c.slug }}</div></td>
                <td class="muted small">{{ c.description }}</td>
                <td>{{ c.productCount }}</td>
                <td class="right nowrap">
                  <button class="btn btn-outline btn-sm" (click)="edit(c)">Edit</button>
                  <button class="btn btn-ghost btn-sm del" (click)="remove(c)" [disabled]="!!c.productCount" [title]="c.productCount ? 'Move or delete its products first' : 'Delete'">Delete</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <form class="card" [formGroup]="form" (ngSubmit)="save()">
        <h3>{{ editing() ? 'Edit category' : 'New category' }}</h3>
        <div class="field">
          <label for="cname">Name</label>
          <input id="cname" class="input" formControlName="name" />
        </div>
        <div class="field">
          <label for="cdesc">Description</label>
          <textarea id="cdesc" class="input" rows="3" formControlName="description"></textarea>
        </div>
        <div class="field">
          <label for="cimg">Image URL</label>
          <input id="cimg" class="input" formControlName="image" placeholder="/uploads/… or https://…" />
        </div>
        <div class="row">
          <button class="btn" type="submit" [disabled]="form.invalid || busy()">{{ editing() ? 'Save' : 'Create' }}</button>
          @if (editing()) { <button class="btn btn-ghost" type="button" (click)="cancel()">Cancel</button> }
        </div>
      </form>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 1fr 320px; gap: 24px; align-items: start; }
    .del { color: var(--c-danger); }
    tr.editing { background: var(--c-primary-50); }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } }
  `,
})
export class AdminCategories {
  private catalog = inject(CatalogService);
  private toast = inject(ToastService);

  protected categories = rxResource({ stream: () => this.catalog.categories(true) });
  protected editing = signal<Category | null>(null);
  protected busy = signal(false);

  protected form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    description: ['', Validators.maxLength(300)],
    image: [''],
  });

  protected edit(c: Category) {
    this.editing.set(c);
    this.form.setValue({ name: c.name, description: c.description ?? '', image: c.image ?? '' });
  }

  protected cancel() {
    this.editing.set(null);
    this.form.reset();
  }

  protected async save() {
    this.busy.set(true);
    try {
      const body = this.form.getRawValue();
      const current = this.editing();
      await firstValueFrom(current ? this.catalog.updateCategory(current._id, body) : this.catalog.createCategory(body));
      this.toast.success(current ? 'Category updated' : 'Category created');
      this.cancel();
      this.categories.reload();
    } catch (e) {
      this.toast.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(c: Category) {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try {
      await firstValueFrom(this.catalog.deleteCategory(c._id));
      this.toast.success('Category deleted');
      this.categories.reload();
    } catch (e) {
      this.toast.error(e);
    }
  }
}
