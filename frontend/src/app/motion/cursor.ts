import { Component, ElementRef, NgZone, OnDestroy, afterNextRender, inject, viewChild } from '@angular/core';
import { gsap } from 'gsap';
import { MotionService } from './motion.service';

/** Dot + trailing ring cursor. Grows over links and buttons; shows a label for [data-cursor="View"]. */
@Component({
  selector: 'app-cursor',
  template: `
    <div class="ring" #ring><span #label></span></div>
    <div class="dot" #dot></div>
  `,
  styles: `
    :host { position: fixed; inset: 0; pointer-events: none; z-index: 9999; display: none; }
    :host(.on) { display: block; }
    .dot, .ring { position: fixed; top: 0; left: 0; border-radius: 50%; pointer-events: none; will-change: transform; }
    .dot { width: 6px; height: 6px; margin: -3px 0 0 -3px; background: #fff; mix-blend-mode: difference; }
    .ring {
      width: 38px; height: 38px; margin: -19px 0 0 -19px; border: 1px solid rgb(255 255 255 / 0.45);
      display: grid; place-items: center; transition: width 0.35s var(--ease), height 0.35s var(--ease), margin 0.35s var(--ease),
        background 0.3s, border-color 0.3s, opacity 0.3s;
      span { font-size: 0.72rem; font-weight: 600; letter-spacing: 0.06em; color: #0b0b12; opacity: 0; transition: opacity 0.2s; }
    }
    :host(.hover) .ring { width: 60px; height: 60px; margin: -30px 0 0 -30px; background: rgb(139 123 255 / 0.18); border-color: rgb(196 188 255 / 0.7); }
    :host(.label) .ring { width: 84px; height: 84px; margin: -42px 0 0 -42px; background: #fff; border-color: #fff; }
    :host(.label) .ring span { opacity: 1; }
    :host(.label) .dot { opacity: 0; }
    :host(.text) .ring { opacity: 0; }
    :host(.down) .ring { width: 28px; height: 28px; margin: -14px 0 0 -14px; }
    :host(.hidden) { opacity: 0; }
  `,
})
export class Cursor implements OnDestroy {
  private host = inject(ElementRef<HTMLElement>);
  private zone = inject(NgZone);
  private motion = inject(MotionService);
  private dot = viewChild.required<ElementRef<HTMLElement>>('dot');
  private ring = viewChild.required<ElementRef<HTMLElement>>('ring');
  private label = viewChild.required<ElementRef<HTMLElement>>('label');
  private cleanup: (() => void)[] = [];

  constructor() {
    afterNextRender(() => {
      if (!this.motion.finePointer || this.motion.reduced) return;
      this.zone.runOutsideAngular(() => this.start());
    });
  }

  private start() {
    const host = this.host.nativeElement as HTMLElement;
    host.classList.add('on');
    document.documentElement.classList.add('has-cursor');
    const dx = gsap.quickTo(this.dot().nativeElement, 'x', { duration: 0.08 });
    const dy = gsap.quickTo(this.dot().nativeElement, 'y', { duration: 0.08 });
    const rx = gsap.quickTo(this.ring().nativeElement, 'x', { duration: 0.45, ease: 'power3.out' });
    const ry = gsap.quickTo(this.ring().nativeElement, 'y', { duration: 0.45, ease: 'power3.out' });

    const move = (e: PointerEvent) => {
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
      host.classList.remove('hidden');
    };
    const over = (e: PointerEvent) => {
      const t = e.target as Element | null;
      const labelled = t?.closest('[data-cursor]');
      const interactive = t?.closest('a, button, [role="button"], label, select, [data-magnetic]');
      const typing = t?.closest('input, textarea');
      host.classList.toggle('label', !!labelled);
      host.classList.toggle('hover', !labelled && !!interactive);
      host.classList.toggle('text', !!typing);
      this.label().nativeElement.textContent = labelled?.getAttribute('data-cursor') ?? '';
    };
    const down = () => host.classList.add('down');
    const up = () => host.classList.remove('down');
    const leave = () => host.classList.add('hidden');

    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerover', over, { passive: true });
    addEventListener('pointerdown', down);
    addEventListener('pointerup', up);
    document.addEventListener('pointerleave', leave);
    this.cleanup.push(() => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerover', over);
      removeEventListener('pointerdown', down);
      removeEventListener('pointerup', up);
      document.removeEventListener('pointerleave', leave);
      document.documentElement.classList.remove('has-cursor');
    });
  }

  ngOnDestroy() {
    this.cleanup.forEach((fn) => fn());
  }
}
