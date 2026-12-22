import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { AdminService } from '../core/order.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Role, User } from '../core/models';

@Component({
  selector: 'app-admin-users',
  imports: [DatePipe, FormsModule],
  template: `
    <div class="page-head"><div><h1>Customers &amp; staff</h1><span class="muted">One account system for shoppers, store admins and delivery partners. The role decides which app they get after login.</span></div></div>
    <form class="row mb" (ngSubmit)="applied.set(q().trim())">
      <input class="input grow" type="search" name="q" [(ngModel)]="q" placeholder="Search by name or email" />
      <button class="btn btn-outline" type="submit">Search</button>
    </form>

    @if (users.value(); as list) {
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th class="right">Actions</th></tr></thead>
          <tbody>
            @for (u of list; track u._id) {
              <tr>
                <td><strong>{{ u.name }}</strong> @if (u._id === me()?._id) { <span class="muted small">(you)</span> }</td>
                <td>{{ u.email }}</td>
                <td><span class="badge role" [class]="u.role">{{ roleLabel[u.role] }}</span>@if (u.zone) { <div class="muted small">{{ u.zone }}</div> }</td>
                <td>{{ u.createdAt | date: 'mediumDate' }}</td>
                <td class="right nowrap">
                  @if (u._id !== me()?._id) {
                    <select class="input role-pick" [ngModel]="u.role" (ngModelChange)="setRole(u, $event)" [attr.aria-label]="'Role for ' + u.name">
                      <option value="customer">Customer</option>
                      <option value="admin">Admin</option>
                      <option value="delivery">Delivery partner</option>
                    </select>
                    <button class="btn btn-ghost btn-sm del" (click)="remove(u)">Delete</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="center muted">No users found.</td></tr>
            }
          </tbody>
        </table>
      </div>
    } @else if (users.isLoading()) {
      <div class="spinner"></div>
    }
  `,
  styles: `.del { color: var(--c-danger); }
    .role-pick { width: auto; padding: 6px 10px; font-size: 0.84rem; display: inline-block; }
    .badge.role.admin { background: var(--c-primary-50); color: var(--t-violet); }
    .badge.role.delivery { background: rgb(34 211 238 / 0.14); color: var(--t-cyan); }
  `,
})
export class AdminUsers {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  protected me = inject(AuthService).user;

  protected q = signal('');
  protected applied = signal('');
  protected users = rxResource({ params: () => this.applied(), stream: ({ params }) => this.admin.users(params) });

  protected roleLabel: Record<Role, string> = { customer: 'Customer', admin: 'Admin', delivery: 'Delivery partner' };

  protected async setRole(u: User, role: Role) {
    if (role === u.role) return;
    if (!confirm(`Make ${u.name} a ${this.roleLabel[role].toLowerCase()}? They will see that app the next time they log in.`)) {
      this.users.reload();
      return;
    }
    try {
      await firstValueFrom(this.admin.setRole(u._id, role));
      this.toast.success(`${u.name} is now a ${this.roleLabel[role].toLowerCase()}`);
      this.users.reload();
    } catch (e) {
      this.toast.error(e);
      this.users.reload();
    }
  }

  protected async remove(u: User) {
    if (!confirm(`Delete ${u.name} (${u.email})? This cannot be undone.`)) return;
    try {
      await firstValueFrom(this.admin.deleteUser(u._id));
      this.toast.success('User deleted');
      this.users.reload();
    } catch (e) {
      this.toast.error(e);
    }
  }
}
