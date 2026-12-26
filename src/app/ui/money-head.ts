import { Component, inject, input } from '@angular/core';
import { LucideEye, LucideEyeOff } from '@lucide/angular';
import { Appearance } from '../state/appearance';
import { PageHead } from './page-head';
import { PartTabs } from './part-tabs';

/** The top of every Money screen: one heading, and the parts of Money beside each other. */
@Component({
  selector: 'app-money-head',
  imports: [LucideEye, LucideEyeOff, PageHead, PartTabs],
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
    <app-part-tabs of="Money" [tabs]="tabs" />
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
