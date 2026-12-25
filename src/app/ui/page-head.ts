import { Component, computed, input } from '@angular/core';
import { sectionAt } from './sections';

/** The top of a section: its name, one line about it, and its button. */
@Component({
  selector: 'app-page-head',
  host: { class: 'block' },
  template: `
    <div
      class="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pb-7 pt-3 lg:pb-9 lg:pt-4"
    >
      <div class="min-w-0">
        <h1>{{ heading() || section().name }}</h1>
        <p class="mt-1.5 text-soft">{{ line() || section().about }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2"><ng-content /></div>
    </div>
  `,
})
export class PageHead {
  readonly path = input.required<string>();
  readonly heading = input('');
  readonly line = input('');
  protected readonly section = computed(() => sectionAt(this.path()));
}
