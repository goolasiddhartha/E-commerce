import { Component, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { OrderService } from '../core/order.service';

@Component({
  selector: 'app-my-orders',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <div class="container page">
      <div class="page-head"><h1>My orders</h1></div>
      @if (orders.isLoading()) {
        <div class="spinner"></div>
      } @else if (orders.error()) {
        <div class="alert error">Could not load your orders.</div>
      } @else if (orders.value()?.length) {
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr><th>Order</th><th>Date</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              @for (o of orders.value(); track o._id) {
                <tr>
                  <td class="nowrap"><a [routerLink]="['/orders', o._id]">#{{ o._id.slice(-8).toUpperCase() }}</a></td>
                  <td class="nowrap">{{ o.createdAt | date: 'mediumDate' }}</td>
                  <td>{{ o.items.length }}</td>
                  <td><strong>{{ o.totalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</strong></td>
                  <td>
                    @if (o.isPaid) { <span class="badge success">Paid</span> } @else { <span class="badge pending">Unpaid</span> }
                  </td>
                  <td><span class="badge" [class]="o.status">{{ o.status }}</span></td>
                  <td class="right"><a [routerLink]="['/orders', o._id]" class="btn btn-outline btn-sm">View</a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <div class="empty card">
          <h3>No orders yet</h3>
          <p>When you place an order it will appear here.</p>
          <a routerLink="/shop" class="btn">Start shopping</a>
        </div>
      }
    </div>
  `,
})
export class MyOrdersPage {
  private service = inject(OrderService);
  protected orders = rxResource({ stream: () => this.service.mine() });
}
