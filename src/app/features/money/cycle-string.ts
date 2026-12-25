import { Component, computed, input } from '@angular/core';
import { addDays, daysBetween, IsoDate } from '../../core/dates/dates';
import { Cycle } from '../../core/money/cycle';
import { BillDue } from '../../state/planner-store';
import { DayPipe } from '../../ui/pipes';

const SAG_PX = 16;
/** Widest label, as a share of the string on a laptop. */
const LABEL_PERCENT = 16;

/** A kite string from payday to payday, with bills tied on at their real dates. The bill list says the same in text. */
@Component({
  selector: 'app-cycle-string',
  host: { class: 'block' },
  imports: [DayPipe],
  template: `
    <div class="flex justify-between gap-4">
      <span
        ><span class="block text-soft">Payday</span
        ><span class="font-display text-2xl">{{ cycle().start | day }}</span></span
      >
      <span class="text-right"
        ><span class="block text-soft">Next payday</span
        ><span class="font-display text-2xl">{{ nextPayday() | day }}</span></span
      >
    </div>
    <div class="relative mx-2 h-20 lg:h-28" aria-hidden="true">
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        class="absolute inset-x-0 top-7 h-10 w-full overflow-visible"
      >
        <path
          d="M0 0Q50 32 100 0"
          fill="none"
          stroke="var(--line)"
          stroke-width="3"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        class="absolute inset-x-0 top-7 h-10 w-full overflow-visible"
        [style.clip-path]="'inset(-12px ' + (100 - now().left) + '% -12px -3px)'"
      >
        <path
          d="M0 0Q50 32 100 0"
          fill="none"
          stroke="var(--firozi-paper)"
          stroke-width="3"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      @for (mark of marks(); track $index) {
        <span class="absolute" [style.left.%]="mark.left" [style.top.px]="mark.top">
          <span
            class="absolute -left-2 -top-2 h-4 w-4 rotate-45 rounded-[3px] border-[3px] ring-2 ring-sheet"
            [class]="
              mark.due.paid
                ? 'border-[var(--tota-paper)] bg-[var(--tota-paper)]'
                : 'border-[var(--rani-paper)] bg-sheet'
            "
          ></span>
          <span
            class="absolute left-0 hidden -translate-x-1/2 whitespace-nowrap text-[0.9375rem] lg:block"
            [style.top.px]="mark.labelTop"
            >{{ mark.due.bill.name }},
            {{ mark.due.paid ? 'paid' : 'due ' + (mark.due.dueDate | day) }}</span
          >
        </span>
      }
      <span class="absolute" [style.left.%]="now().left" [style.top.px]="now().top">
        <span class="absolute -top-5 left-0 h-7 w-0.5 -translate-x-1/2 bg-firozi"></span>
        <span class="absolute -top-11 left-0 -translate-x-1/2 font-semibold text-firozi"
          >Today</span
        >
      </span>
    </div>
  `,
})
export class CycleString {
  readonly cycle = input.required<Cycle>();
  readonly today = input.required<IsoDate>();
  readonly bills = input.required<readonly BillDue[]>();

  protected readonly nextPayday = computed(() => addDays(this.cycle().end, 1));
  protected readonly now = computed(() => this.place(this.today()));
  protected readonly marks = computed(() => {
    let previous = { left: -100, low: true };
    return this.bills().map((due) => {
      const place = this.place(due.dueDate);
      // Drops a label to a second line only when it would touch the one before it.
      const low = place.left - previous.left < LABEL_PERCENT && !previous.low;
      previous = { left: place.left, low };
      return { due, ...place, labelTop: low ? 34 : 12 };
    });
  });

  private place(date: IsoDate): { left: number; top: number } {
    const t =
      daysBetween(this.cycle().start, date) / daysBetween(this.cycle().start, this.nextPayday());
    return { left: t * 100, top: 28 + SAG_PX * 4 * t * (1 - t) };
  }
}
