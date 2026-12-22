import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ToastService, errorMessage } from '../core/toast.service';
import { Address } from '../core/models';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, DatePipe, RouterLink],
  template: `
    <div class="container page narrow">
      <nav class="crumbs"><a routerLink="/account">My account</a> / Profile &amp; address</nav>
      <div class="page-head">
        <div>
          <h1>Profile</h1>
          @if (auth.user(); as u) {
            <span class="muted">Member since {{ u.createdAt | date: 'longDate' }}</span>
          }
        </div>
        @if (auth.isAdmin()) { <span class="badge admin">Administrator</span> }
      </div>

      <form class="card mb" [formGroup]="account" (ngSubmit)="saveAccount()">
        <h3>Account details</h3>
        <div class="form-grid">
          <div class="field"><label for="name">Name</label><input id="name" class="input" formControlName="name" /></div>
          <div class="field"><label for="email">Email</label><input id="email" class="input" type="email" formControlName="email" /></div>
        </div>
        <button class="btn" type="submit" [disabled]="account.invalid || account.pristine || busy()">Save changes</button>
      </form>

      <form class="card mb" [formGroup]="password" (ngSubmit)="savePassword()">
        <h3>Change password</h3>
        <div class="form-grid">
          <div class="field full"><label for="cur">Current password</label><input id="cur" class="input" type="password" formControlName="currentPassword" autocomplete="current-password" /></div>
          <div class="field"><label for="new">New password</label><input id="new" class="input" type="password" formControlName="newPassword" autocomplete="new-password" /><span class="hint">At least 6 characters</span></div>
          <div class="field"><label for="confirm">Confirm new password</label><input id="confirm" class="input" type="password" formControlName="confirm" autocomplete="new-password" /></div>
        </div>
        @if (pwError()) { <div class="alert error">{{ pwError() }}</div> }
        <button class="btn" type="submit" [disabled]="password.invalid || busy()">Update password</button>
      </form>

      <form class="card" [formGroup]="address" (ngSubmit)="saveAddress()">
        <h3>Default shipping address</h3>
        <div class="form-grid">
          <div class="field full"><label for="fn">Full name</label><input id="fn" class="input" formControlName="fullName" /></div>
          <div class="field full"><label for="addr">Street address</label><input id="addr" class="input" formControlName="address" /></div>
          <div class="field"><label for="city">City</label><input id="city" class="input" formControlName="city" /></div>
          <div class="field"><label for="pc">Postal code</label><input id="pc" class="input" formControlName="postalCode" /></div>
          <div class="field"><label for="country">Country</label><input id="country" class="input" formControlName="country" /></div>
          <div class="field"><label for="phone">Phone</label><input id="phone" class="input" formControlName="phone" /></div>
        </div>
        <button class="btn" type="submit" [disabled]="address.invalid || address.pristine || busy()">Save address</button>
      </form>
    </div>
  `,
  styles: `.narrow { max-width: 760px; } .crumbs { color: var(--c-muted); font-size: 0.85rem; margin-bottom: 8px; } .crumbs a { color: var(--t-violet); }`,
})
export class ProfilePage {
  protected auth = inject(AuthService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);
  protected busy = signal(false);
  protected pwError = signal('');

  protected account = this.fb.nonNullable.group({
    name: [this.auth.user()?.name ?? '', [Validators.required, Validators.maxLength(80)]],
    email: [this.auth.user()?.email ?? '', [Validators.required, Validators.email]],
  });

  protected password = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirm: ['', Validators.required],
  });

  protected address = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    address: ['', Validators.required],
    city: ['', Validators.required],
    postalCode: ['', Validators.required],
    country: ['', Validators.required],
    phone: ['', [Validators.required, Validators.pattern(/^[+\d][\d\s-]{5,19}$/)]],
  });

  constructor() {
    const addr = this.auth.user()?.shippingAddress;
    if (addr) this.address.patchValue(addr);
  }

  private async save(body: Parameters<AuthService['updateProfile']>[0], message: string) {
    this.busy.set(true);
    try {
      await firstValueFrom(this.auth.updateProfile(body));
      this.toast.success(message);
      return true;
    } catch (e) {
      this.toast.error(e);
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  protected async saveAccount() {
    if (await this.save(this.account.getRawValue(), 'Profile updated')) this.account.markAsPristine();
  }

  protected async savePassword() {
    this.pwError.set('');
    const { currentPassword, newPassword, confirm } = this.password.getRawValue();
    if (newPassword !== confirm) {
      this.pwError.set('New passwords do not match');
      return;
    }
    this.busy.set(true);
    try {
      await firstValueFrom(this.auth.updateProfile({ currentPassword, newPassword }));
      this.toast.success('Password updated');
      this.password.reset();
    } catch (e) {
      this.pwError.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }

  protected async saveAddress() {
    if (await this.save({ shippingAddress: this.address.getRawValue() as Address }, 'Address saved')) this.address.markAsPristine();
  }
}
