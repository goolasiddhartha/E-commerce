import { Component, ElementRef, inject, signal, afterNextRender } from '@angular/core';
import { gsap } from 'gsap';
import { MotionService } from './motion.service';

const KEY = 'shopcloud.intro';

/** First-visit intro: counter to 100, then the curtain lifts. Shown once per browser session. */
@Component({
  selector: 'app-preloader',
  template: `
    @if (show()) {
      <div class="pre" #pre>
        <div class="inner">
          <div class="brand"><span class="mark">S</span>Shop<b>Cloud</b></div>
          <div class="line"><i [style.transform]="'scaleX(' + count() / 100 + ')'"></i></div>
          <div class="row"><span>Loading the store</span><span class="num">{{ count() }}%</span></div>
        </div>
      </div>
    }
  `,
  styles: `
    .pre {
      position: fixed; inset: 0; z-index: 10000; display: grid; place-items: center;
      background: radial-gradient(circle at 50% 40%, #16142b, var(--c-bg) 70%);
    }
    .inner { width: min(420px, 80vw); }
    .brand { font-family: var(--font-display); font-size: 2.2rem; font-weight: 600; display: flex; align-items: center; gap: 12px; margin-bottom: 26px; }
    .brand b { background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .mark { width: 44px; height: 44px; border-radius: 13px; background: var(--grad); display: grid; place-items: center; font-weight: 800; font-size: 1.4rem; box-shadow: var(--glow); }
    .line { height: 2px; background: rgb(var(--ink) / 0.1); overflow: hidden; border-radius: 2px; }
    .line i { display: block; height: 100%; background: var(--grad); transform-origin: left; }
    .row { display: flex; justify-content: space-between; margin-top: 12px; color: var(--c-muted); font-size: 0.85rem; letter-spacing: 0.04em; }
    .num { font-family: var(--font-display); color: var(--c-text); font-variant-numeric: tabular-nums; }
  `,
})
export class Preloader {
  private host = inject(ElementRef<HTMLElement>);
  private motion = inject(MotionService);
  protected show = signal(!this.motion.reduced && typeof sessionStorage !== 'undefined' && !sessionStorage.getItem(KEY));
  protected count = signal(0);

  constructor() {
    if (!this.show()) return;
    sessionStorage.setItem(KEY, '1');
    afterNextRender(() => {
      const state = { v: 0 };
      const pre = (this.host.nativeElement as HTMLElement).querySelector('.pre') as HTMLElement;
      gsap
        .timeline({ onComplete: () => this.show.set(false) })
        .to(state, { v: 100, duration: 1.3, ease: 'power2.inOut', onUpdate: () => this.count.set(Math.round(state.v)) })
        .to(pre.querySelector('.inner'), { y: -30, opacity: 0, duration: 0.45, ease: 'power2.in' })
        .to(pre, { clipPath: 'inset(0 0 100% 0)', duration: 0.85, ease: 'expo.inOut' }, '-=0.1');
    });
  }
}
