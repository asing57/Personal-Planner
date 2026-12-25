import { Component, computed, input, signal } from '@angular/core';
import { formatDate, IsoDate } from '../core/dates/dates';

/** Seven days as bars, with the target as a line. Point at a day, or tab to it, to read it. */
@Component({
  selector: 'app-week-bars',
  host: { class: 'block' },
  template: `
    <p class="mb-2 min-h-6 text-[0.9375rem] text-soft" aria-hidden="true">{{ caption() }}</p>
    <div class="relative" (mouseleave)="shown.set(null)">
      <div
        class="absolute inset-x-0 border-t border-dashed border-control"
        aria-hidden="true"
        [style.bottom.%]="(target() / top()) * 100"
      ></div>
      <ol class="flex h-32 items-end gap-2">
        @for (day of days(); track day.date; let last = $last) {
          <li
            class="group flex h-full flex-1 items-end justify-center rounded-lg outline-offset-1"
            tabindex="0"
            [attr.aria-label]="say()(day)"
            (mouseenter)="shown.set(day)"
            (focus)="shown.set(day)"
            (blur)="shown.set(null)"
          >
            <span
              class="block w-full max-w-9 rounded-t-lg bg-paper transition-[height,opacity] duration-500"
              [style.height.%]="(day.value / top()) * 100"
              [style.min-height.px]="4"
              [class.opacity-50]="shown() ? shown()!.date !== day.date : !last"
            ></span>
          </li>
        }
      </ol>
    </div>
    <ol class="mt-1.5 flex gap-2 text-center text-[0.8125rem] text-soft" aria-hidden="true">
      @for (day of days(); track day.date; let last = $last) {
        <li class="flex-1" [class]="last ? 'font-semibold !text-syahi' : ''">
          {{ dayName(day.date) }}
        </li>
      }
    </ol>
  `,
})
export class WeekBars {
  readonly days = input.required<{ date: IsoDate; value: number }[]>();
  readonly target = input.required<number>();
  readonly say = input.required<(day: { date: IsoDate; value: number }) => string>();
  protected readonly shown = signal<{ date: IsoDate; value: number } | null>(null);
  protected readonly top = computed(
    () => Math.max(this.target(), ...this.days().map(({ value }) => value)) * 1.08 || 1,
  );
  protected readonly caption = computed(() => {
    const day = this.shown() ?? this.days().at(-1);
    return day ? this.say()(day) : '';
  });
  protected dayName = (date: IsoDate): string => formatDate(date, 'dayName').slice(0, 1);
}
