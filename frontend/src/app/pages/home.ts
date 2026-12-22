import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { CatalogService } from '../core/catalog.service';
import { ToastService } from '../core/toast.service';
import { DeviceScene } from '../three/device-scene';
import { CountUp } from '../motion/count-up';
import { MotionService } from '../motion/motion.service';
import { ThemeToggle } from '../shared/theme-toggle';

const HEADLINE = ['The', 'latest', 'tech,', '|', 'beautifully', 'priced.'];

@Component({
  selector: 'app-home',
  imports: [RouterLink, DeviceScene, CountUp, ThemeToggle],
  template: `
    <!-- Public landing page for visitors who are not logged in. Logged-in users never see it:
         the guest guard sends them straight to their own app (shop, admin console or delivery app). -->
    <header class="lnav" [class.scrolled]="motion.progress() > 0.002">
      <div class="container lnav-bar">
        <a routerLink="/" class="logo" aria-label="ShopCloud"><span class="mark">S</span><span>Shop<b>Cloud</b></span></a>
        <nav class="anchors">
          <button (click)="motion.scrollTo('#categories')">Categories</button>
          <button (click)="motion.scrollTo('#how')">How it works</button>
          <button (click)="motion.scrollTo('#why')">Why ShopCloud</button>
        </nav>
        <div class="auth-ctas">
          <app-theme-toggle />
          <a routerLink="/login" class="btn btn-ghost">Log in</a>
          <a routerLink="/register" class="btn" data-magnetic="0.2">Create account</a>
        </div>
      </div>
    </header>

    <section class="hero">
      <div class="scene">
        @if (sceneProducts(); as ps) {
          <app-device-scene variant="hero" [products]="ps" [hint]="true" (pick)="openCategory($event)">
            <div class="fallback-art">
              @for (p of ps.slice(0, 3); track p.name) {
                <img class="photo" [src]="p.image" [alt]="p.name" />
              }
            </div>
          </app-device-scene>
        }
      </div>
      <div class="container hero-inner">
        <div class="copy">
          <span class="eyebrow">Electronics · Gadgets · Accessories</span>
          <h1 class="split">
            @for (w of headline; track $index) {
              @if (w === '|') { <br /> } @else {
                <span class="w"><span [style.--i]="$index" [class.grad-text]="$index > 3">{{ w }}</span></span>{{ ' ' }}
              }
            }
          </h1>
          <p class="lead" data-reveal="3">
            Smartphones, laptops, tablets and audio from Apple, Samsung, Dell, Asus and more.
            Genuine products, 18% GST included at checkout, free shipping over ₹999.
          </p>
          <div class="row ctas" data-reveal="4">
            <a routerLink="/register" class="btn btn-lg" data-magnetic>Start shopping →</a>
            <a routerLink="/login" class="btn btn-lg btn-outline" data-magnetic>I have an account</a>
          </div>
          <div class="stats" data-reveal="5">
            <div><strong><app-count [value]="total() ?? 0" /></strong><span>products</span></div>
            <div><strong><app-count [value]="categories()?.length ?? 0" /></strong><span>categories</span></div>
            <div><strong>2–4</strong><span>days delivery</span></div>
          </div>
        </div>
      </div>
      <button class="scroll-cue" (click)="motion.scrollTo('#explore')" aria-label="Scroll down"><span>Scroll</span><i></i></button>
    </section>

    <div class="container page" id="explore">

      <section class="section" id="categories">
        <div class="head" data-reveal>
          <div>
            <span class="eyebrow">Categories</span>
            <h2>Shop by category</h2>
          </div>
          <a routerLink="/shop" class="more">View all →</a>
        </div>
        @if (categories(); as cats) {
          <div class="cats" data-stagger>
            @for (c of cats; track c._id; let i = $index) {
              <a class="cat" [routerLink]="['/shop']" [queryParams]="{ category: c.slug }" data-tilt="10" data-cursor="Open">
                <div class="photo pic"><img [src]="c.image" [alt]="c.name" loading="lazy" /></div>
                <div class="cat-meta">
                  <strong>{{ c.name }}</strong>
                  <span>{{ c.productCount }} products</span>
                </div>
                <span class="arrow">→</span>
              </a>
            }
          </div>
        } @else {
          <div class="cats">@for (i of [1, 2, 3, 4, 5]; track i) { <div class="skeleton" style="height: 240px"></div> }</div>
        }
      </section>

      <section class="section" id="how">
        <div class="head" data-reveal>
          <div>
            <span class="eyebrow">How it works</span>
            <h2>From tap to doorstep</h2>
          </div>
        </div>
        <ol class="flow" data-stagger>
          <li><span class="n">1</span><strong>Order in a minute</strong><span class="muted">Pay by card or choose cash on delivery. GST invoice included.</span></li>
          <li><span class="n">2</span><strong>Packed the same day</strong><span class="muted">Sealed stock from authorised distributors, checked before it leaves.</span></li>
          <li><span class="n">3</span><strong>A real person delivers it</strong><span class="muted">See your delivery partner's name and call them from the order page.</span></li>
          <li><span class="n">4</span><strong>Track every step</strong><span class="muted">Live status and updates in your account until it reaches you.</span></li>
        </ol>
      </section>

      <section class="section bento" id="why" data-stagger>
        <div class="tile big">
          <span class="eyebrow">Why ShopCloud</span>
          <h3>Genuine devices.<br /><span class="grad-text">Honest prices.</span></h3>
          <p class="muted">Every product ships sealed from authorised distributors, with GST invoice and brand warranty.</p>
          <div class="orbit" aria-hidden="true"><i></i><i></i><i></i></div>
        </div>
        <div class="tile"><span class="ico">🚚</span><strong>Free shipping</strong><span class="muted">On orders over ₹999, delivered in 2–4 days</span></div>
        <div class="tile"><span class="ico">🔒</span><strong>Secure checkout</strong><span class="muted">Card or cash on delivery</span></div>
        <div class="tile"><span class="ico">📦</span><strong>Live tracking</strong><span class="muted">Placed → packed → shipped → delivered</span></div>
        <div class="tile"><span class="ico">↩️</span><strong>Easy cancellation</strong><span class="muted">Cancel any time before it ships</span></div>
      </section>

    </div>

    <section class="join container" data-reveal>
      <div>
        <h2>Ready to <span class="grad-text">upgrade?</span></h2>
        <p class="muted">Create a free account to shop, track deliveries live and reorder in one tap.</p>
      </div>
      <div class="row">
        <a routerLink="/register" class="btn btn-lg" data-magnetic>Create free account →</a>
        <a routerLink="/login" class="btn btn-lg btn-outline">Log in</a>
      </div>
    </section>
    <footer class="lfoot container">
      <span>© {{ year }} ShopCloud · Cloud-Based E-Commerce Application</span>
      <span class="muted">Store staff and delivery partners: <a routerLink="/login">log in here</a></span>
    </footer>
  `,
  styles: `
    .lnav { position: fixed; top: 0; left: 0; right: 0; z-index: 50; transition: background 0.4s, border-color 0.4s, backdrop-filter 0.4s; border-bottom: 1px solid transparent; }
    .lnav.scrolled { background: rgb(var(--paper) / 0.72); backdrop-filter: blur(18px) saturate(1.4); border-color: var(--c-border); }
    .lnav-bar { display: flex; align-items: center; gap: 24px; height: 76px; }
    .logo { display: flex; align-items: center; gap: 10px; font-family: var(--font-display); font-size: 1.3rem; font-weight: 600; color: var(--c-text); }
    .logo b { background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .mark { width: 36px; height: 36px; border-radius: 11px; background: var(--grad); display: grid; place-items: center; font-weight: 800; box-shadow: var(--glow); color: #fff; }
    .anchors { display: flex; gap: 4px; margin: 0 auto; }
    .anchors button { background: none; border: 0; color: var(--c-text-2); font: inherit; font-weight: 500; padding: 8px 14px; border-radius: 999px; cursor: pointer; transition: color 0.3s, background 0.3s; }
    .anchors button:hover { color: var(--c-strong); background: var(--c-surface-2); }
    .auth-ctas { display: flex; gap: 8px; align-items: center; }
    .join { display: flex; align-items: center; justify-content: space-between; gap: 24px; flex-wrap: wrap; margin-top: 40px; padding: 40px; border-radius: 28px;
      background: linear-gradient(120deg, rgb(139 123 255 / 0.16), rgb(34 211 238 / 0.08)); border: 1px solid rgb(139 123 255 / 0.3); }
    .join h2 { margin: 0 0 6px; font-size: clamp(1.8rem, 3vw, 2.6rem); }
    .join p { margin: 0; }
    .lfoot { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding: 36px 24px 48px; font-size: 0.86rem; color: var(--c-muted); }
    .hero { position: relative; min-height: 100vh; padding-top: 76px; display: flex; align-items: center; overflow: hidden; }
    .scene { position: absolute; inset: 0 0 0 34%; }
    .fallback-art { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 18px; }
    .fallback-art img { width: 26%; aspect-ratio: 1; object-fit: contain; border-radius: 24px; padding: 18px; }
    .hero-inner { position: relative; z-index: 1; width: 100%; pointer-events: none; }
    .copy { max-width: 600px; pointer-events: auto; }
    .hero h1 { font-size: clamp(2.6rem, 6vw, 5.2rem); line-height: 0.98; margin: 18px 0 22px; letter-spacing: -0.045em; }
    .lead { color: var(--c-text-2); font-size: 1.1rem; max-width: 500px; margin: 0 0 30px; }
    .ctas { gap: 14px; }
    .stats { display: flex; gap: 40px; margin-top: 42px; }
    .stats div { display: flex; flex-direction: column; }
    .stats strong { font-family: var(--font-display); font-size: 2rem; font-weight: 600; }
    .stats span { color: var(--c-muted); font-size: 0.82rem; }
    .scroll-cue { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); background: none; border: 0; color: var(--c-muted); display: flex; flex-direction: column; align-items: center; gap: 8px; font: inherit; font-size: 0.7rem; letter-spacing: 0.2em; text-transform: uppercase; cursor: pointer; z-index: 1; }
    .scroll-cue i { width: 1px; height: 46px; background: linear-gradient(var(--c-primary), transparent); position: relative; overflow: hidden; }
    .scroll-cue i::after { content: ''; position: absolute; left: 0; top: -40%; width: 1px; height: 40%; background: #fff; animation: cue 1.8s var(--ease) infinite; }
    @keyframes cue { to { top: 110%; } }

    .track {
      display: flex; align-items: center; gap: 18px; padding: 16px 20px; margin-bottom: 20px; color: var(--c-text) !important;
      border-radius: 20px; border: 1px solid var(--c-border); background: linear-gradient(100deg, rgb(139 123 255 / 0.12), rgb(var(--ink) / 0.02) 60%);
      transition: border-color 0.4s, transform 0.5s var(--ease);
    }
    .track:hover { border-color: rgb(139 123 255 / 0.5); transform: translateY(-3px); }
    .track .thumb { width: 64px; height: 64px; border-radius: 14px; padding: 6px; flex-shrink: 0; }
    .track .thumb img { width: 100%; height: 100%; object-fit: contain; }
    .track .grow { flex: 1; min-width: 0; }
    .bar { height: 4px; border-radius: 4px; background: rgb(var(--ink) / 0.08); margin: 8px 0 4px; max-width: 420px; overflow: hidden; }
    .bar i { display: block; height: 100%; background: var(--grad); border-radius: 4px; animation: grow-bar 1.6s 0.4s both var(--ease); }
    @keyframes grow-bar { from { width: 0 !important; } }
    .status-text { color: var(--t-violet); }
    .go { color: var(--t-violet); font-weight: 600; white-space: nowrap; }
    .go b { display: inline-block; transition: transform 0.4s var(--ease); }
    .track:hover .go b { transform: translateX(6px); }

    .section { margin-top: 84px; }
    .head { display: flex; align-items: end; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 26px; }
    .head h2 { font-size: clamp(1.8rem, 3.2vw, 2.6rem); margin: 10px 0 0; }
    .more { color: var(--t-violet); font-weight: 500; }

    .cats { display: grid; grid-template-columns: repeat(5, 1fr); gap: 18px; }
    .cat {
      position: relative; border-radius: 22px; padding: 10px; color: var(--c-text) !important; border: 1px solid var(--c-border);
      background: linear-gradient(180deg, rgb(var(--ink) / 0.05), rgb(var(--ink) / 0.015)); transition: border-color 0.4s, box-shadow 0.5s var(--ease);
    }
    .cat:hover { border-color: rgb(139 123 255 / 0.5); box-shadow: 0 30px 60px -28px rgb(139 123 255 / 0.6); }
    .pic { border-radius: 16px; aspect-ratio: 1; overflow: hidden; }
    .pic img { width: 100%; height: 100%; object-fit: contain; padding: 16px; transition: transform 0.9s var(--ease); }
    .cat:hover .pic img { transform: scale(1.1) rotate(-3deg); }
    .cat-meta { display: flex; flex-direction: column; padding: 12px 6px 4px; }
    .cat-meta span { color: var(--c-muted); font-size: 0.82rem; }
    .arrow { position: absolute; right: 18px; bottom: 20px; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: var(--c-surface-2); transition: background 0.4s, transform 0.4s var(--ease); }
    .cat:hover .arrow { background: var(--grad); transform: rotate(-45deg); }

    .flow { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; counter-reset: none; }
    .flow li { position: relative; display: flex; flex-direction: column; gap: 6px; padding: 22px; border-radius: 20px; border: 1px solid var(--c-border); background: var(--c-surface); }
    .flow .n { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; color: #fff; background: var(--grad); margin-bottom: 8px; }
    .flow .muted { font-size: 0.88rem; }
    @media (max-width: 900px) { .flow { grid-template-columns: 1fr 1fr; } }
    @media (max-width: 560px) { .flow { grid-template-columns: 1fr; } }
    .cd { display: flex; flex-direction: column; align-items: center; min-width: 56px; padding: 8px 6px; border-radius: 14px; background: var(--c-surface-2); border: 1px solid var(--c-border); }
    .cd b { font-family: var(--font-display); font-size: 1.4rem; font-variant-numeric: tabular-nums; }
    .cd small { font-size: 0.64rem; color: var(--c-muted); text-transform: uppercase; letter-spacing: 0.1em; }

    .bento { display: grid; grid-template-columns: 1.6fr 1fr 1fr; grid-template-rows: auto auto; gap: 18px; }
    .tile {
      position: relative; overflow: hidden; border-radius: 22px; padding: 26px; border: 1px solid var(--c-border);
      background: linear-gradient(160deg, rgb(var(--ink) / 0.05), rgb(var(--ink) / 0.015)); display: flex; flex-direction: column; gap: 6px;
      transition: border-color 0.4s, transform 0.5s var(--ease);
    }
    .tile:hover { border-color: rgb(139 123 255 / 0.45); transform: translateY(-4px); }
    .tile.big { grid-row: span 2; justify-content: flex-end; min-height: 320px; background: radial-gradient(circle at 80% 20%, rgb(139 123 255 / 0.3), transparent 50%), linear-gradient(160deg, rgb(var(--ink) / 0.06), rgb(var(--ink) / 0.015)); }
    .tile.big h3 { font-size: clamp(1.8rem, 3vw, 2.6rem); margin: 10px 0; }
    .tile.big p { max-width: 380px; margin: 0; }
    .ico { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; font-size: 1.5rem; background: var(--c-primary-50); margin-bottom: 10px; transition: transform 0.6s var(--ease); }
    .tile:hover .ico { transform: rotate(-10deg) scale(1.1); }
    .orbit { position: absolute; right: -40px; top: -40px; width: 260px; height: 260px; }
    .orbit i { position: absolute; inset: 0; border-radius: 50%; border: 1px solid rgb(196 188 255 / 0.25); animation: spin 18s linear infinite; }
    .orbit i:nth-child(2) { inset: 40px; animation-duration: 12s; animation-direction: reverse; border-color: rgb(103 232 249 / 0.25); }
    .orbit i:nth-child(3) { inset: 80px; animation-duration: 8s; }
    .orbit i::after { content: ''; position: absolute; top: -4px; left: 50%; width: 8px; height: 8px; border-radius: 50%; background: var(--c-accent); box-shadow: 0 0 14px var(--c-accent); }

    @media (max-width: 1000px) {
      .anchors { display: none; }
      .lnav-bar { gap: 10px; }
      .auth-ctas .btn-ghost { display: none; }
      .scene { inset: 0; opacity: 0.45; }
      .cats { grid-template-columns: repeat(3, 1fr); }
      .bento { grid-template-columns: 1fr 1fr; }
      .tile.big { grid-column: span 2; grid-row: auto; }
      .go { display: none; }
    }
    @media (max-width: 600px) {
      .hero { min-height: auto; padding: 60px 0 90px; }
      .cats { grid-template-columns: 1fr 1fr; }
      .stats { gap: 24px; }
      .bento { grid-template-columns: 1fr; }
      .tile.big { grid-column: auto; }
    }
  `,
})
export class HomePage {
  private catalog = inject(CatalogService);
  private router = inject(Router);
  private toast = inject(ToastService);
  protected motion = inject(MotionService);
  protected headline = HEADLINE;
  protected year = new Date().getFullYear();

  protected categories = toSignal(this.catalog.categories());
  private all = toSignal(this.catalog.products({ limit: 50, sort: 'rating' }));
  protected total = computed(() => this.all()?.total);
  private featured = computed(() => this.all()?.items.filter((p) => p.featured).slice(0, 8));
  protected sceneProducts = computed(() => {
    const items = this.featured();
    if (!items?.length) return null;
    const by = (n: string) => items.find((p) => p.name.includes(n));
    const ordered = [...new Set([by('iPhone'), by('MacBook'), by('Zenbook'), by('iPad'), by('AirPods'), ...items].filter((p) => !!p))];
    return ordered.map((p) => ({ name: p.name, price: p.price, image: p.images[0] }));
  });


  // Visitors can look around; opening the store itself asks them to log in first.
  protected openCategory(slug: string) {
    this.toast.success(`Log in to browse ${slug}`);
    this.router.navigate(['/login'], { queryParams: { returnUrl: `/shop?category=${slug}` } });
  }
}
