import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideCalendarDays,
  LucideFlag,
  LucidePlus,
  LucideSearch,
  LucideSettings,
  LucideSun,
  LucideWallet,
} from '@lucide/angular';
import { filter } from 'rxjs';
import { AccountStore } from '../../state/account-store';
import { PlannerStore } from '../../state/planner-store';
import { Logo } from '../../ui/logo';
import { QuickAdd } from '../../ui/quick-add';
import { Consent } from '../account/consent';
import { Editors } from './editors';
import { Search } from './search';

const NOTICE_MS = 6000;
/** Long enough to read, decide and reach the Undo button. */
const UNDO_MS = 20_000;
const SETUP_SEEN_KEY = 'payday-setup-seen';

/** Everything around the four main screens: tabs, search, quick add, messages. */
@Component({
  selector: 'app-shell',
  imports: [
    Consent,
    Editors,
    Logo,
    LucideCalendarDays,
    LucideFlag,
    LucidePlus,
    LucideSearch,
    LucideSettings,
    LucideSun,
    LucideWallet,
    QuickAdd,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Search,
  ],
  templateUrl: './shell.html',
  host: { '(document:keydown)': 'shortcut($event)' },
})
export class Shell {
  protected readonly store = inject(PlannerStore);
  protected readonly account = inject(AccountStore);
  private readonly router = inject(Router);
  private readonly message = viewChild<ElementRef<HTMLElement>>('message');
  protected readonly adding = signal(false);
  protected readonly searching = signal(false);
  private readonly moved = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)),
  );
  protected readonly onSetup = computed(() => {
    this.moved();
    return this.router.url.startsWith('/setup');
  });

  constructor() {
    // Messages go away by themselves, but never while someone points at one or has reached it.
    effect((onCleanup) => {
      const notice = this.store.notice();
      if (!notice) return;
      const wait = notice.undo ? UNDO_MS : NOTICE_MS;
      const close = () => {
        if (this.message()?.nativeElement.matches(':hover, :focus-within'))
          timer = setTimeout(close, wait);
        else this.store.notice.set(null);
      };
      let timer = setTimeout(close, wait);
      onCleanup(() => clearTimeout(timer));
    });
    // Someone new is asked the first questions once. They can skip them all.
    effect(() => {
      const owner = this.store.ownerId();
      if (!owner || this.store.status() !== 'ready' || !this.store.isEmpty()) return;
      if (this.store.offline() || localStorage.getItem(SETUP_SEEN_KEY) === owner) return;
      localStorage.setItem(SETUP_SEEN_KEY, owner);
      untracked(() => void this.router.navigateByUrl('/setup'));
    });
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
    if (event.ctrlKey || event.metaKey || event.altKey || typing) return;
    const dialog = { n: this.adding, '/': this.searching }[event.key.toLowerCase()];
    if (!dialog || document.querySelector('dialog[open]')) return;
    if (this.store.status() !== 'ready' || this.account.blocked()) return;
    event.preventDefault();
    dialog.set(true);
  }
}
