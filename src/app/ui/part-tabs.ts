import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** The parts of one section, beside each other. */
@Component({
  selector: 'app-part-tabs',
  imports: [RouterLink, RouterLinkActive],
  host: { class: 'block' },
  template: `
    <nav
      [attr.aria-label]="'Parts of ' + of()"
      class="mb-6 grid gap-x-7 border-b border-line sm:flex sm:flex-wrap"
      [class]="tabs().length === 3 ? 'grid-cols-3' : 'grid-cols-2'"
    >
      @for (tab of tabs(); track tab.path) {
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
export class PartTabs {
  readonly of = input.required<string>();
  readonly tabs = input.required<readonly { path: string; name: string }[]>();
}
