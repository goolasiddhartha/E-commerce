import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { AdminService } from '../core/order.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { User } from '../core/models';

@Component({
  selector: 'app-admin-users',
  imports: [DatePipe, FormsModule],
  template: `
    <div class="page-head"><h1>Users</h1></div>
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
                <td><span class="badge" [class.admin]="u.role === 'admin'">{{ u.role }}</span></td>
                <td>{{ u.createdAt | date: 'mediumDate' }}</td>
                <td class="right nowrap">
                  @if (u._id !== me()?._id) {
                    <button class="btn btn-outline btn-sm" (click)="toggleRole(u)">
                      {{ u.role === 'admin' ? 'Make customer' : 'Make admin' }}
                    </button>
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
  styles: `.del { color: var(--c-danger); }`,
})
export class AdminUsers {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  protected me = inject(AuthService).user;

  protected q = signal('');
  protected applied = signal('');
  protected users = rxResource({ params: () => this.applied(), stream: ({ params }) => this.admin.users(params) });

  protected async toggleRole(u: User) {
    const role = u.role === 'admin' ? 'customer' : 'admin';
    if (!confirm(`Change ${u.name}'s role to ${role}?`)) return;
    try {
      await firstValueFrom(this.admin.setRole(u._id, role));
      this.toast.success(`${u.name} is now ${role === 'admin' ? 'an admin' : 'a customer'}`);
      this.users.reload();
    } catch (e) {
      this.toast.error(e);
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
