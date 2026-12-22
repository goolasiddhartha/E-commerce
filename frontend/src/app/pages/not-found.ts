import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="container page nf">
      <div class="glow" aria-hidden="true"></div>
      <h1 class="code" data-text="404">404</h1>
      <h2>This page went offline.</h2>
      <p class="muted">The page you're looking for doesn't exist or has moved. Let's get you back to the good stuff.</p>
      <div class="row ctas">
        <a routerLink="/" class="btn btn-lg" data-magnetic>Go home</a>
        <a routerLink="/shop" class="btn btn-lg btn-outline" data-magnetic>Browse products</a>
      </div>
    </div>
  `,
  styles: `
    .nf { position: relative; min-height: 62vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
    .glow { position: absolute; width: 460px; height: 460px; border-radius: 50%; background: radial-gradient(circle, rgb(139 123 255 / 0.35), transparent 65%); filter: blur(20px); animation: breathe 5s ease-in-out infinite; z-index: -1; }
    @keyframes breathe { 50% { transform: scale(1.15); opacity: 0.7; } }
    .code {
      position: relative; font-size: clamp(7rem, 22vw, 15rem); line-height: 0.9; margin: 0; letter-spacing: -0.06em;
      background: var(--grad-text); -webkit-background-clip: text; background-clip: text; color: transparent;
      animation: float 4s ease-in-out infinite;
    }
    .code::before, .code::after { content: attr(data-text); position: absolute; inset: 0; background: inherit; -webkit-background-clip: text; background-clip: text; }
    .code::before { animation: glitch 3s infinite steps(1); clip-path: inset(0 0 60% 0); transform: translateX(-4px); opacity: 0.7; }
    .code::after { animation: glitch 2.4s infinite reverse steps(1); clip-path: inset(55% 0 0 0); transform: translateX(4px); opacity: 0.7; }
    @keyframes glitch { 0%, 88%, 100% { transform: none; opacity: 0; } 90% { transform: translateX(-8px); opacity: 0.8; } 94% { transform: translateX(6px); opacity: 0.8; } }
    @keyframes float { 50% { transform: translateY(-12px); } }
    h2 { margin: 18px 0 8px; font-size: 2rem; }
    p { max-width: 460px; }
    .ctas { justify-content: center; margin-top: 16px; gap: 14px; }
  `,
})
export class NotFoundPage {}
