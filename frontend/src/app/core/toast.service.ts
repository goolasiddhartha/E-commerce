import { Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';

export interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);

  show(message: string, type: Toast['type'] = 'info', ms = 3500) {
    const id = this.nextId++;
    this.toasts.update((t) => [...t, { id, type, message }]);
    setTimeout(() => this.dismiss(id), ms);
  }

  success(message: string) {
    this.show(message, 'success');
  }

  error(errOrMessage: unknown) {
    this.show(errorMessage(errOrMessage), 'error', 5000);
  }

  dismiss(id: number) {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }
}

export function errorMessage(err: unknown): string {
  if (typeof err === 'string') return err;
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Cannot reach the server. Is the API running?';
    return err.error?.message || err.message;
  }
  return 'Something went wrong';
}
