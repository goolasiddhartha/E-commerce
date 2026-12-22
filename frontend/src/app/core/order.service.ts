import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Address, AdminStats, DeliveryPartner, DeliveryRun, Order, OrderStatus, Paged, PaymentMethod, Role, User } from './models';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient);

  create(shippingAddress: Address, paymentMethod: PaymentMethod) {
    return this.http.post<Order>('/api/orders', { shippingAddress, paymentMethod });
  }

  mine() {
    return this.http.get<Order[]>('/api/orders/mine');
  }

  get(id: string) {
    return this.http.get<Order>(`/api/orders/${id}`);
  }

  pay(id: string) {
    return this.http.post<Order>(`/api/orders/${id}/pay`, {});
  }

  cancel(id: string) {
    return this.http.post<Order>(`/api/orders/${id}/cancel`, {});
  }
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);

  stats() {
    return this.http.get<AdminStats>('/api/admin/stats');
  }

  orders(page = 1, status = '') {
    let params = new HttpParams().set('page', page).set('limit', 20);
    if (status) params = params.set('status', status);
    return this.http.get<Paged<Order>>('/api/orders', { params });
  }

  updateOrderStatus(id: string, status: OrderStatus, note?: string, deliveryPartner?: string) {
    return this.http.put<Order>(`/api/orders/${id}/status`, { status, note, ...(deliveryPartner ? { deliveryPartner } : {}) });
  }

  partners() {
    return this.http.get<DeliveryPartner[]>('/api/admin/delivery-partners');
  }

  users(q = '') {
    return this.http.get<User[]>('/api/admin/users', { params: q ? { q } : {} });
  }

  setRole(id: string, role: Role) {
    return this.http.put<User>(`/api/admin/users/${id}/role`, { role });
  }

  deleteUser(id: string) {
    return this.http.delete<void>(`/api/admin/users/${id}`);
  }
}

@Injectable({ providedIn: 'root' })
export class DeliveryService {
  private http = inject(HttpClient);

  run(scope: 'active' | 'done') {
    return this.http.get<DeliveryRun>('/api/delivery/orders', { params: { scope } });
  }

  deliver(id: string, cashCollected: boolean) {
    return this.http.post<Order>(`/api/delivery/orders/${id}/deliver`, { cashCollected });
  }

  attempt(id: string, reason: string) {
    return this.http.post<Order>(`/api/delivery/orders/${id}/attempt`, { reason });
  }
}

export const DELIVERY_FAIL_REASONS = ['Customer not available', 'Address not found', 'Customer asked to reschedule', 'Customer refused the order'];

export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};
