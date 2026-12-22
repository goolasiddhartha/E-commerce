import { Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-toasts',
  template: `
    <div class="toasts" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class]="t.type" role="status">
          <span>{{ t.message }}</span>
          <button (click)="toast.dismiss(t.id)" aria-label="Dismiss">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts { position: fixed; bottom: 20px; right: 20px; display: flex; flex-direction: column; gap: 10px; z-index: 1000; max-width: 360px; }
    .toast {
      display: flex; align-items: flex-start; gap: 12px; justify-content: space-between;
      padding: 12px 14px; border-radius: 10px; color: #fff; background: #1f2937;
      box-shadow: 0 10px 25px rgb(0 0 0 / 0.18); animation: slide 0.2s ease-out;
    }
    .toast.success { background: #047857; }
    .toast.error { background: #b91c1c; }
    .toast button { background: none; border: 0; color: inherit; font-size: 1.2rem; cursor: pointer; line-height: 1; opacity: 0.8; }
    @keyframes slide { from { transform: translateY(10px); opacity: 0; } }
  `,
})
export class Toasts {
  protected toast = inject(ToastService);
}
