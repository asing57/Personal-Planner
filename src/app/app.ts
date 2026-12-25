import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideCalendarDays,
  LucideFlag,
  LucidePlus,
  LucideSun,
  LucideWallet,
} from '@lucide/angular';
import { Consent } from './features/account/consent';
import { AccountStore } from './state/account-store';
import { PlannerStore } from './state/planner-store';
import { QuickAdd } from './ui/quick-add';

type Theme = 'device' | 'light' | 'dark';
const THEME_KEY = 'payday-theme';
const NOTICE_MS = 6000;

@Component({
  selector: 'app-root',
  imports: [
    Consent,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    QuickAdd,
    LucideCalendarDays,
    LucideFlag,
    LucidePlus,
    LucideSun,
    LucideWallet,
  ],
  templateUrl: './app.html',
  host: { '(document:keydown)': 'shortcut($event)' },
})
export class App {
  protected readonly store = inject(PlannerStore);
  protected readonly account = inject(AccountStore);
  protected readonly adding = signal(false);
  protected readonly theme = signal((localStorage.getItem(THEME_KEY) as Theme | null) ?? 'device');

  constructor() {
    this.applyTheme();
    // Plain messages go away by themselves. Messages with Undo stay until the person decides.
    effect((onCleanup) => {
      const notice = this.store.notice();
      if (!notice || notice.undo) return;
      const timer = setTimeout(() => this.store.notice.set(null), NOTICE_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected setTheme(theme: Theme): void {
    this.theme.set(theme);
    localStorage.setItem(THEME_KEY, theme);
    this.applyTheme();
  }

  protected undo(): void {
    const undo = this.store.notice()?.undo;
    this.store.notice.set(null);
    undo?.();
  }

  protected skipToMain(event: Event, main: HTMLElement): void {
    event.preventDefault();
    main.focus();
  }

  protected shortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    const typing = target.matches('input:not([type=checkbox], [type=radio]), textarea, select');
    if (event.key.toLowerCase() !== 'n' || event.ctrlKey || event.metaKey || event.altKey || typing)
      return;
    if (document.querySelector('dialog[open]') || this.store.status() !== 'ready') return;
    if (this.account.blocked()) return;
    event.preventDefault();
    this.adding.set(true);
  }

  private applyTheme(): void {
    const root = document.documentElement;
    if (this.theme() === 'device') delete root.dataset['theme'];
    else root.dataset['theme'] = this.theme();
  }
}
