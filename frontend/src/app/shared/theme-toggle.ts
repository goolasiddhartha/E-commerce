import { Component, inject } from '@angular/core';
import { ThemeService } from '../core/theme.service';

/** Small sun / moon button that switches between light and dark mode. Used on every screen. */
@Component({
  selector: 'app-theme-toggle',
  template: `
    <button class="tt" type="button" (click)="theme.toggle()"
      [attr.aria-label]="theme.theme() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
      [attr.title]="theme.theme() === 'dark' ? 'Light mode' : 'Dark mode'">
      <svg viewBox="0 0 24 24" aria-hidden="true" [class.dark]="theme.theme() === 'dark'">
        <g class="sun">
          <circle cx="12" cy="12" r="4.2" />
          @for (a of rays; track a) {
            <line x1="12" y1="2.6" x2="12" y2="4.6" [attr.transform]="'rotate(' + a + ' 12 12)'" />
          }
        </g>
        <path class="moon" d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  `,
  styles: `
    :host { display: inline-flex; }
    .tt { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; pointer-events: auto;
      background: var(--c-surface); border: 1px solid var(--c-border); color: var(--c-text-2); transition: background 0.2s, color 0.2s, transform 0.3s var(--ease); }
    .tt:hover { color: var(--c-strong); background: var(--c-surface-2); transform: rotate(-12deg); }
    svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; overflow: visible; }
    .sun, .moon { transform-origin: 12px 12px; transition: transform 0.5s var(--ease), opacity 0.35s; }
    /* Dark mode shows the sun (tap for light); light mode shows the moon. */
    svg:not(.dark) .sun { transform: rotate(-90deg) scale(0.4); opacity: 0; }
    svg.dark .moon { transform: rotate(90deg) scale(0.4); opacity: 0; }
  `,
})
export class ThemeToggle {
  protected theme = inject(ThemeService);
  protected rays = [0, 45, 90, 135, 180, 225, 270, 315];
}
