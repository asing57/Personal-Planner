import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AccountStore } from '../../state/account-store';
import { Logo } from '../../ui/logo';

/** The frame around pages that anyone can open. */
@Component({
  selector: 'app-public-page',
  imports: [Logo, RouterLink, RouterOutlet],
  template: `
    <div class="flex min-h-dvh flex-col">
      <header
        class="mx-auto flex min-h-[4.5rem] w-full max-w-[1500px] items-center gap-x-2 px-4 sm:gap-x-6 sm:px-6 lg:px-10"
      >
        <a routerLink="/" class="mr-auto flex min-h-11 items-center"
          ><app-logo><span class="max-[25rem]:sr-only">Payday Planner</span></app-logo></a
        >
        <a routerLink="/pricing" class="flex min-h-11 items-center px-2 font-semibold">Pricing</a>
        @if (account.account()) {
          <a routerLink="/today" class="btn">Open my plan</a>
        } @else if (account.available) {
          <a routerLink="/sign-in" class="btn">Sign in</a>
        } @else {
          <a routerLink="/today" class="btn">Open the app</a>
        }
      </header>
      <main class="flex-1"><router-outlet /></main>
      <footer class="mt-16 border-t border-line">
        <div
          class="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-8 px-4 py-6 sm:px-6 lg:px-10"
        >
          <p class="mr-auto py-2 text-soft">Plan your month from payday to payday.</p>
          <a routerLink="/pricing" class="text-btn">Pricing</a>
          <a routerLink="/privacy" class="text-btn">Privacy</a>
          <a routerLink="/terms" class="text-btn">Terms</a>
        </div>
      </footer>
    </div>
  `,
})
export class PublicPage {
  protected readonly account = inject(AccountStore);
}
