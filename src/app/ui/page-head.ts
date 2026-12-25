import { Component, computed, inject, input } from '@angular/core';
import { LucideDynamicIcon } from '@lucide/angular';
import { PlannerStore } from '../state/planner-store';
import { sectionAt } from './sections';

/** The top of a section: its picture and colour, its name, one line about it, and its button. */
@Component({
  selector: 'app-page-head',
  imports: [LucideDynamicIcon],
  host: { class: 'block' },
  template: `
    <div class="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 pb-5 pt-2">
      <div class="hued flex min-w-0 items-center gap-4" [style.--hue]="section().hue">
        <span class="chip-icon !h-13 !w-13 !rounded-2xl" aria-hidden="true">
          <svg [lucideIcon]="section().icon" size="25"></svg>
        </span>
        <div class="min-w-0">
          <h1>{{ heading() || section().name }}</h1>
          <p class="mt-1 text-soft">{{ line() || section().about }}</p>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2"><ng-content /></div>
    </div>
    @if (memoryOnly() && !store.isSample()) {
      <p class="mb-5 rounded-2xl bg-firozi-wash px-5 py-3">
        <strong class="font-[650]">This section is new.</strong> You can try it, but it is not saved
        to your account yet, so what you add here disappears when you reload.
      </p>
    }
  `,
})
export class PageHead {
  readonly path = input.required<string>();
  readonly heading = input('');
  readonly line = input('');
  /** For the sections that have no tables in the database yet. */
  readonly memoryOnly = input(false);
  protected readonly store = inject(PlannerStore);
  protected readonly section = computed(() => sectionAt(this.path()));
}
