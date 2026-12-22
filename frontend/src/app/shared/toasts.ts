import { Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-toasts',
  template: `
    <div class="toasts" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class]="t.type" role="status">
          <span class="ico">{{ t.type === 'error' ? '!' : '✓' }}</span>
          <span class="msg">{{ t.message }}</span>
          <button (click)="toast.dismiss(t.id)" aria-label="Dismiss">×</button>
          <i class="timer"></i>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts { position: fixed; bottom: 24px; right: 24px; display: flex; flex-direction: column; gap: 10px; z-index: 1000; max-width: 380px; }
    .toast {
      position: relative; overflow: hidden; display: flex; align-items: center; gap: 12px;
      padding: 13px 14px; border-radius: 16px; color: var(--c-text);
      background: rgb(20 19 34 / 0.88); backdrop-filter: blur(18px); border: 1px solid var(--c-border-strong);
      box-shadow: 0 24px 50px -16px rgb(0 0 0 / 0.8); animation: slide 0.6s var(--ease);
    }
    .ico { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: 0.8rem; font-weight: 800; flex-shrink: 0; background: var(--grad); color: #fff; }
    .toast.success .ico { background: linear-gradient(135deg, #10b981, #22d3ee); }
    .toast.error .ico { background: linear-gradient(135deg, #ef4444, #f97316); }
    .msg { flex: 1; font-size: 0.92rem; }
    .toast button { background: none; border: 0; color: var(--c-muted); font-size: 1.3rem; cursor: pointer; line-height: 1; }
    .toast button:hover { color: var(--c-strong); }
    .timer { position: absolute; left: 0; bottom: 0; height: 2px; width: 100%; background: var(--grad); transform-origin: left; animation: timer 3.5s linear forwards; }
    @keyframes slide { from { transform: translateX(40px) scale(0.95); opacity: 0; } }
    @keyframes timer { to { transform: scaleX(0); } }
  `,
})
export class Toasts {
  protected toast = inject(ToastService);
}
