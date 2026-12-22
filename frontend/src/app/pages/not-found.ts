import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="container page">
      <div class="empty card">
        <h1 class="code">404</h1>
        <h3>Page not found</h3>
        <p>The page you're looking for doesn't exist or has moved.</p>
        <div class="row" style="justify-content: center">
          <a routerLink="/" class="btn">Go home</a>
          <a routerLink="/shop" class="btn btn-outline">Browse products</a>
        </div>
      </div>
    </div>
  `,
  styles: `.code { font-size: 4rem; color: var(--c-primary); margin: 0; }`,
})
export class NotFoundPage {}
