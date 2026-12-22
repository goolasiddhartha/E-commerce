import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CartService } from '../core/cart.service';
import { AuthService } from '../core/auth.service';
import { OrderService } from '../core/order.service';
import { ToastService, errorMessage } from '../core/toast.service';
import { Address, PaymentMethod } from '../core/models';

@Component({
  selector: 'app-checkout',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink],
  template: `
    <div class="container page">
      <div class="page-head"><h1>Checkout</h1></div>

      @if (cart.cart().items.length === 0 && !cart.loading()) {
        <div class="empty card">
          <h3>Your cart is empty</h3>
          <a routerLink="/shop" class="btn">Go shopping</a>
        </div>
      } @else {
        <form class="layout" [formGroup]="form" (ngSubmit)="placeOrder()">
          <div class="stack">
            <section class="card">
              <h3>1. Shipping address</h3>
              <div class="form-grid" formGroupName="shippingAddress">
                <div class="field full">
                  <label for="fullName">Full name</label>
                  <input id="fullName" class="input" formControlName="fullName" autocomplete="name" />
                  @if (invalid('shippingAddress.fullName')) { <span class="error">Full name is required</span> }
                </div>
                <div class="field full">
                  <label for="address">Street address</label>
                  <input id="address" class="input" formControlName="address" autocomplete="street-address" />
                  @if (invalid('shippingAddress.address')) { <span class="error">Address is required</span> }
                </div>
                <div class="field">
                  <label for="city">City</label>
                  <input id="city" class="input" formControlName="city" autocomplete="address-level2" />
                  @if (invalid('shippingAddress.city')) { <span class="error">City is required</span> }
                </div>
                <div class="field">
                  <label for="postalCode">Postal code</label>
                  <input id="postalCode" class="input" formControlName="postalCode" autocomplete="postal-code" />
                  @if (invalid('shippingAddress.postalCode')) { <span class="error">Postal code is required</span> }
                </div>
                <div class="field">
                  <label for="country">Country</label>
                  <input id="country" class="input" formControlName="country" autocomplete="country-name" />
                  @if (invalid('shippingAddress.country')) { <span class="error">Country is required</span> }
                </div>
                <div class="field">
                  <label for="phone">Phone</label>
                  <input id="phone" class="input" formControlName="phone" autocomplete="tel" placeholder="+1 555 010 2030" />
                  @if (invalid('shippingAddress.phone')) { <span class="error">Enter a valid phone number</span> }
                </div>
              </div>
            </section>

            <section class="card">
              <h3>2. Payment method</h3>
              <label class="pay-opt" [class.active]="form.value.paymentMethod === 'card'">
                <input type="radio" value="card" formControlName="paymentMethod" />
                <div>
                  <strong>Card payment (simulated)</strong>
                  <div class="muted small">Demo mode: you'll confirm a simulated payment on the next page. No card details are collected.</div>
                </div>
              </label>
              <label class="pay-opt" [class.active]="form.value.paymentMethod === 'cod'">
                <input type="radio" value="cod" formControlName="paymentMethod" />
                <div>
                  <strong>Cash on delivery</strong>
                  <div class="muted small">Pay when your order arrives.</div>
                </div>
              </label>
            </section>
          </div>

          <aside class="card summary">
            <h3>3. Review order</h3>
            @for (item of cart.cart().items; track item.product._id) {
              <div class="mini">
                @if (item.product.image) { <img [src]="item.product.image" alt="" /> }
                <span class="grow small">{{ item.product.name }} × {{ item.qty }}</span>
                <span class="small">{{ item.product.price * item.qty | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
              </div>
            }
            <div class="summary-line mt"><span>Items</span><span>{{ cart.cart().itemsPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
            <div class="summary-line"><span>Shipping</span><span>{{ cart.cart().shippingPrice ? (cart.cart().shippingPrice | currency: 'INR' : 'symbol' : '1.0-0') : 'Free' }}</span></div>
            <div class="summary-line"><span>GST (18%)</span><span>{{ cart.cart().taxPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
            <div class="summary-line total"><span>Total</span><span>{{ cart.cart().totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</span></div>
            @if (error()) { <div class="alert error mt">{{ error() }}</div> }
            <button class="btn btn-lg btn-block mt" type="submit" [disabled]="submitting() || cart.loading()">
              {{ submitting() ? 'Placing order…' : 'Place order' }}
            </button>
            <a routerLink="/cart" class="small center back">← Back to cart</a>
          </aside>
        </form>
      }
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 1fr 360px; gap: 24px; align-items: start; }
    .pay-opt { display: flex; gap: 12px; align-items: flex-start; padding: 16px; border: 1px solid var(--c-border); border-radius: 16px; margin-bottom: 10px; cursor: pointer; transition: border-color 0.3s, background 0.3s, transform 0.4s var(--ease); }
    .pay-opt:hover { transform: translateY(-2px); border-color: var(--c-border-strong); }
    .pay-opt.active { border-color: var(--c-primary); background: var(--c-primary-50); box-shadow: 0 0 0 4px rgb(139 123 255 / 0.12); }
    .pay-opt input { margin-top: 4px; accent-color: var(--c-primary); }
    .summary { position: sticky; top: 130px; }
    .mini { display: flex; gap: 12px; align-items: center; padding: 7px 0; }
    .mini img { width: 46px; height: 46px; border-radius: 12px; object-fit: contain; padding: 3px; background: var(--c-photo); }
    section.card, aside.card { animation: rise 0.8s var(--ease) both; }
    section.card + section.card { animation-delay: 0.1s; }
    aside.card { animation-delay: 0.18s; }
    @keyframes rise { from { opacity: 0; transform: translateY(24px); filter: blur(6px); } }
    .back { display: block; margin-top: 12px; }
    @media (max-width: 860px) { .layout { grid-template-columns: 1fr; } .summary { position: static; } }
  `,
})
export class CheckoutPage {
  protected cart = inject(CartService);
  private auth = inject(AuthService);
  private orders = inject(OrderService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private fb = inject(FormBuilder);

  protected submitting = signal(false);
  protected error = signal('');

  protected form = this.fb.nonNullable.group({
    shippingAddress: this.fb.nonNullable.group({
      fullName: ['', [Validators.required, Validators.maxLength(80)]],
      address: ['', [Validators.required, Validators.maxLength(200)]],
      city: ['', Validators.required],
      postalCode: ['', Validators.required],
      country: ['', Validators.required],
      phone: ['', [Validators.required, Validators.pattern(/^[+\d][\d\s-]{5,19}$/)]],
    }),
    paymentMethod: ['card' as PaymentMethod, Validators.required],
  });

  constructor() {
    const user = this.auth.user();
    this.form.controls.shippingAddress.patchValue(user?.shippingAddress ?? { fullName: user?.name ?? '' });
    this.cart.reload().catch(() => {});
  }

  protected invalid(path: string) {
    const c = this.form.get(path);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  protected async placeOrder() {
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    try {
      const { shippingAddress, paymentMethod } = this.form.getRawValue();
      const order = await firstValueFrom(this.orders.create(shippingAddress as Address, paymentMethod));
      this.cart.resetLocal();
      this.auth.refreshMe().subscribe({ error: () => {} });
      this.toast.success('Order placed successfully!');
      this.router.navigate(['/orders', order._id], { queryParams: { placed: 1 } });
    } catch (e) {
      this.error.set(errorMessage(e));
      this.cart.reload().catch(() => {});
    } finally {
      this.submitting.set(false);
    }
  }
}
