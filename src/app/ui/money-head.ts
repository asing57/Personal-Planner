import { Component, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LucideEye, LucideEyeOff } from '@lucide/angular';
import { Appearance } from '../state/appearance';
import { PageHead } from './page-head';

/** The top of every Money screen: one heading, and the parts of Money beside each other. */
@Component({
  selector: 'app-money-head',
  imports: [LucideEye, LucideEyeOff, PageHead, RouterLink, RouterLinkActive],
  host: { class: 'block' },
  template: `
    <app-page-head path="money" [line]="line()" class="[&>div]:!pb-5">
      <ng-content />
      <button
        type="button"
        class="btn btn-quiet"
        [attr.aria-pressed]="appearance.private()"
        (click)="appearance.hideAmounts(!appearance.private())"
      >
        @if (appearance.private()) {
          <svg lucideEye size="18" aria-hidden="true"></svg>
        } @else {
          <svg lucideEyeOff size="18" aria-hidden="true"></svg>
        }
        Hide amounts
      </button>
    </app-page-head>
    <nav
      aria-label="Parts of Money"
      class="mb-6 grid grid-cols-2 gap-x-7 border-b border-line sm:flex sm:flex-wrap"
    >
      @for (tab of tabs; track tab.path) {
        <a
          [routerLink]="tab.path"
          routerLinkActive="!border-firozi font-semibold !text-firozi"
          [routerLinkActiveOptions]="{ exact: true }"
          ariaCurrentWhenActive="page"
          class="-mb-px flex min-h-11 items-center border-b-2 border-transparent text-soft hover:text-syahi"
          >{{ tab.name }}</a
        >
      }
    </nav>
  `,
})
export class MoneyHead {
  readonly line = input('');
  protected readonly appearance = inject(Appearance);
  protected readonly tabs = [
    { path: '/money', name: 'This month' },
    { path: '/money/own', name: 'What I own' },
    { path: '/money/buckets', name: 'Four Buckets' },
    { path: '/money/sip', name: 'SIP calculator' },
  ];
}
