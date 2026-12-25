import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronRight } from '@lucide/angular';

/** The top of a card on Today. The heading opens the section it belongs to. */
@Component({
  selector: 'app-card-head',
  imports: [LucideChevronRight, RouterLink],
  host: { class: 'flex items-center justify-between gap-3' },
  template: `
    <h2 [id]="headId()">
      <a
        [routerLink]="'/' + path()"
        class="group -my-1 flex min-h-11 items-center gap-2 hover:text-firozi"
      >
        {{ heading() }}
        <svg
          lucideChevronRight
          size="18"
          class="mt-1 text-soft transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        ></svg>
      </a>
    </h2>
    <ng-content />
  `,
})
export class CardHead {
  readonly path = input.required<string>();
  readonly heading = input.required<string>();
  readonly headId = input.required<string>();
}
