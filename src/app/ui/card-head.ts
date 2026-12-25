import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronRight, LucideDynamicIcon } from '@lucide/angular';
import { sectionAt } from './sections';

/** The top of a card on Today. The heading opens the section it belongs to. */
@Component({
  selector: 'app-card-head',
  imports: [LucideChevronRight, LucideDynamicIcon, RouterLink],
  host: { class: 'flex items-center justify-between gap-3' },
  template: `
    <h2 class="hued" [id]="headId()" [style.--hue]="section().hue">
      <a
        [routerLink]="'/' + path()"
        class="group -my-1 flex min-h-11 items-center gap-2.5 hover:underline hover:underline-offset-4"
      >
        <span class="chip-icon !h-9 !w-9 !rounded-xl" aria-hidden="true">
          <svg [lucideIcon]="section().icon" size="19"></svg>
        </span>
        {{ heading() }}
        <svg
          lucideChevronRight
          size="18"
          class="-ml-1 text-soft transition-transform group-hover:translate-x-0.5"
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
  protected readonly section = computed(() => sectionAt(this.path()));
}
