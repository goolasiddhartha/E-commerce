import { Injectable, NgZone, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import Lenis from 'lenis';
import { gsap } from 'gsap';

/**
 * Site-wide motion: Lenis smooth scrolling, scroll-triggered reveals and pointer effects.
 *
 * Templates opt in with plain attributes, so no directive imports are needed:
 *   data-reveal="2"   fade/slide in when scrolled into view (number = delay step)
 *   data-stagger      reveal each child one after another
 *   data-magnetic     element is pulled towards the cursor
 *   data-tilt         3D tilt with a light glare that follows the cursor
 */
@Injectable({ providedIn: 'root' })
export class MotionService {
  private zone = inject(NgZone);
  private router = inject(Router);

  readonly reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly finePointer = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  /** 0..1 scroll progress of the current page. */
  readonly progress = signal(0);

  private lenis?: Lenis;
  private seen = new WeakSet<Element>();
  private io?: IntersectionObserver;
  private started = false;

  init() {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;
    this.zone.runOutsideAngular(() => {
      if (!this.reduced) {
        this.lenis = new Lenis({ duration: 1.15, smoothWheel: true, wheelMultiplier: 0.95 });
        gsap.ticker.add((t) => this.lenis!.raf(t * 1000));
        gsap.ticker.lagSmoothing(0);
        this.lenis.on('scroll', (e: Lenis) => this.progress.set(e.progress || 0));
      } else {
        addEventListener('scroll', () => this.progress.set(this.nativeProgress()), { passive: true });
      }

      this.io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            e.target.classList.add('in');
            this.io!.unobserve(e.target);
          }
        },
        { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
      );

      new MutationObserver((records) => {
        for (const r of records) r.addedNodes.forEach((n) => n instanceof Element && this.scan(n));
      }).observe(document.body, { childList: true, subtree: true });
      this.scan(document.body);
    });

    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.lenis?.scrollTo(0, { immediate: true, force: true });
      this.progress.set(0);
    });
  }

  scrollTo(target: string | HTMLElement | number) {
    if (this.lenis) this.lenis.scrollTo(target, { offset: -90, duration: 1.4 });
    else if (typeof target === 'number') scrollTo({ top: target });
    else (typeof target === 'string' ? document.querySelector(target) : target)?.scrollIntoView();
  }

  private nativeProgress() {
    const max = document.documentElement.scrollHeight - innerHeight;
    return max > 0 ? scrollY / max : 0;
  }

  private scan(root: Element) {
    const pick = (sel: string) => [...(root.matches(sel) ? [root] : []), ...root.querySelectorAll(sel)];

    if (!this.reduced) {
      for (const el of pick('[data-reveal]')) {
        if (this.seen.has(el)) continue;
        this.seen.add(el);
        const step = Number(el.getAttribute('data-reveal')) || 0;
        (el as HTMLElement).style.setProperty('--rv-delay', `${step * 0.09}s`);
        el.classList.add('rv');
        this.io!.observe(el);
      }
      for (const parent of pick('[data-stagger]')) {
        [...parent.children].forEach((el, i) => {
          if (this.seen.has(el)) return;
          this.seen.add(el);
          (el as HTMLElement).style.setProperty('--rv-delay', `${(i % 8) * 0.07}s`);
          el.classList.add('rv');
          this.io!.observe(el);
        });
      }
    }

    if (this.finePointer && !this.reduced) {
      for (const el of pick('[data-magnetic]')) this.once(el, () => this.magnetic(el as HTMLElement));
      for (const el of pick('[data-tilt]')) this.once(el, () => this.tilt(el as HTMLElement));
    }
  }

  private bound = new WeakSet<Element>();
  private once(el: Element, fn: () => void) {
    if (this.bound.has(el)) return;
    this.bound.add(el);
    fn();
  }

  private magnetic(el: HTMLElement) {
    const strength = Number(el.dataset['magnetic']) || 0.35;
    const x = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' });
    const y = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * strength);
      y((e.clientY - r.top - r.height / 2) * strength);
    });
    el.addEventListener('pointerleave', () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' });
    });
  }

  private tilt(el: HTMLElement) {
    const max = Number(el.dataset['tilt']) || 8;
    el.style.transformStyle = 'preserve-3d';
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', `${px * 100}%`);
      el.style.setProperty('--my', `${py * 100}%`);
      gsap.to(el, {
        rotateY: (px - 0.5) * max * 2,
        rotateX: (0.5 - py) * max * 2,
        transformPerspective: 900,
        duration: 0.5,
        ease: 'power2.out',
      });
    });
    el.addEventListener('pointerleave', () => {
      gsap.to(el, { rotateX: 0, rotateY: 0, duration: 0.8, ease: 'power3.out' });
    });
  }
}
