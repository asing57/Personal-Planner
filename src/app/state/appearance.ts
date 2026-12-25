import { Injectable, signal } from '@angular/core';

export type Theme = 'device' | 'light' | 'dark';
export type SkyPhase = 'morning' | 'day' | 'evening' | 'night';
const THEME_KEY = 'payday-theme';

/** The time of day in India decides the sky, wherever the person is. */
export function skyPhase(now: Date): SkyPhase {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(now),
  );
  if (hour < 5 || hour >= 19) return 'night';
  if (hour < 9) return 'morning';
  return hour < 16 ? 'day' : 'evening';
}

@Injectable({ providedIn: 'root' })
export class Appearance {
  readonly theme = signal((localStorage.getItem(THEME_KEY) as Theme | null) ?? 'device');
  readonly sky = signal(skyPhase(new Date()));

  constructor() {
    this.apply();
    setInterval(() => this.sky.set(skyPhase(new Date())), 60_000);
  }

  setTheme(theme: Theme): void {
    this.theme.set(theme);
    localStorage.setItem(THEME_KEY, theme);
    this.apply();
  }

  private apply(): void {
    const root = document.documentElement;
    if (this.theme() === 'device') delete root.dataset['theme'];
    else root.dataset['theme'] = this.theme();
  }
}
