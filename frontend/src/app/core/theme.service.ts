import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';
const KEY = 'shopcloud.theme';

/**
 * Light / dark theme. The choice is saved per browser; with no saved choice it follows the
 * operating system. index.html applies the saved theme before Angular starts, so there is no flash.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(initial());

  constructor() {
    apply(this.theme());
    // Follow the OS setting until the user picks one themselves.
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
      if (!localStorage.getItem(KEY)) this.set(e.matches ? 'light' : 'dark', false);
    });
  }

  toggle() {
    this.set(this.theme() === 'dark' ? 'light' : 'dark');
  }

  set(theme: Theme, remember = true) {
    const root = document.documentElement;
    root.classList.add('theme-anim');
    this.theme.set(theme);
    apply(theme);
    if (remember) localStorage.setItem(KEY, theme);
    setTimeout(() => root.classList.remove('theme-anim'), 500);
  }
}

function initial(): Theme {
  const saved = localStorage.getItem(KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function apply(theme: Theme) {
  document.documentElement.dataset['theme'] = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f5f5fa' : '#07070d');
}
