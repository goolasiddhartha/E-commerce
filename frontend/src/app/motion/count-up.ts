import { Component, ElementRef, OnDestroy, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MotionService } from './motion.service';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** Number that counts up from 0 the first time it scrolls into view. */
@Component({
  selector: 'app-count',
  template: `{{ text() }}{{ suffix() }}`,
  styles: `:host { font-variant-numeric: tabular-nums; }`,
})
export class CountUp implements OnDestroy {
  readonly value = input.required<number>();
  readonly currency = input(false);
  readonly suffix = input('');
  readonly duration = input(1600);

  private motion = inject(MotionService);
  private el = inject(ElementRef<HTMLElement>);
  private shown = signal(0);
  private visible = signal(false);
  private io?: IntersectionObserver;
  private raf = 0;

  protected text = computed(() => (this.currency() ? inr : num).format(this.shown()));

  constructor() {
    if (typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) {
          this.visible.set(true);
          this.io?.disconnect();
        }
      });
      queueMicrotask(() => this.io?.observe(this.el.nativeElement));
    } else this.visible.set(true);

    effect(() => {
      const target = this.value() ?? 0;
      if (!this.visible()) return;
      if (this.motion.reduced) return this.shown.set(target);
      const from = untracked(this.shown); // don't re-run on every animation frame
      const start = performance.now();
      cancelAnimationFrame(this.raf);
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / this.duration());
        const eased = 1 - Math.pow(2, -10 * t);
        this.shown.set(from + (target - from) * (t === 1 ? 1 : eased));
        if (t < 1) this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    });
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.raf);
    this.io?.disconnect();
  }
}
