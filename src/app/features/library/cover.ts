import { Component, computed, input } from '@angular/core';
import { ShelfItem } from '../../data/life';

/** A drawn cover: cut-paper shapes in the colour of the title, different for each kind. */
@Component({
  selector: 'app-cover',
  host: { class: 'hued block', '[style.--hue]': 'item().hue' },
  template: `
    <span
      class="relative block aspect-[2/3] overflow-hidden rounded-r-xl rounded-l-[4px] shadow-md"
    >
      <svg viewBox="0 0 80 120" class="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="80" height="120" fill="var(--paper-light)" />
        <g [attr.transform]="'rotate(' + turn() + ' 40 84)'">
          @switch (item().kind) {
            @case ('Course') {
              <path d="M8 104V74H28V60H48V46H72V104Z" fill="var(--paper)" />
              <circle cx="60" cy="34" r="7" fill="var(--safed)" />
            }
            @case ('Show') {
              <circle cx="40" cy="78" r="26" fill="var(--paper)" />
              <path d="M32 65L54 78L32 91Z" fill="var(--safed)" />
            }
            @case ('Film') {
              <circle cx="40" cy="78" r="26" fill="var(--paper)" />
              <path d="M32 65L54 78L32 91Z" fill="var(--safed)" />
            }
            @default {
              <path d="M40 48L64 76L40 110L16 76Z" fill="var(--paper)" />
              <path d="M40 48L64 76L40 110Z" fill="var(--safed)" opacity="0.85" />
            }
          }
        </g>
        <path d="M0 104C24 92 50 112 80 98V120H0Z" fill="var(--paper)" opacity="0.6" />
        <rect width="5" height="120" fill="#000" opacity="0.1" />
      </svg>
      @if (titled()) {
        <span
          class="absolute inset-x-0 top-0 p-2.5 pl-3.5 text-left font-display text-[0.9375rem] font-bold leading-tight text-[#231a2e]"
          style="overflow-wrap: anywhere"
          >{{ item().title }}</span
        >
      }
    </span>
  `,
})
export class Cover {
  readonly item = input.required<ShelfItem>();
  readonly titled = input(false);
  protected readonly turn = computed(() => (this.item().title.length % 5) * 4 - 8);
}
