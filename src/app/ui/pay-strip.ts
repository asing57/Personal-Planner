import { Component, computed, input } from '@angular/core';
import { SafeToSpend } from '../core/money/safe-to-spend';
import { MoneyPipe } from './pipes';

/** Where this cycle's pay goes: one strip of kite paper, cut into four. */
@Component({
  selector: 'app-pay-strip',
  imports: [MoneyPipe],
  host: { class: 'block' },
  template: `
    <div class="flex h-6 gap-0.5 overflow-hidden rounded-md" aria-hidden="true">
      @for (part of parts(); track part.name) {
        @if (part.amount > 0) {
          <span
            class="min-w-1"
            [style.flex-grow]="part.amount"
            [style.flex-basis.px]="0"
            [style.background]="part.colour"
            [title]="part.name + ' ' + (part.amount | money)"
          ></span>
        }
      }
    </div>
    <dl class="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
      @for (part of parts(); track part.name) {
        <div>
          <dt class="flex items-center gap-2 text-[0.9375rem] text-soft">
            <span
              class="h-2.5 w-2.5 flex-none rotate-45 rounded-[2px]"
              [style.background]="part.colour"
            ></span
            >{{ part.name }}
          </dt>
          <dd class="text-xl font-[700]">{{ part.amount | money }}</dd>
        </div>
      }
    </dl>
  `,
})
export class PayStrip {
  readonly sum = input.required<SafeToSpend>();
  protected readonly parts = computed(() => {
    const { fixedPayments, plannedSavings, expenses, amount } = this.sum();
    return [
      { name: 'Bills and EMIs', amount: fixedPayments, colour: 'var(--part-bills)' },
      { name: 'Savings', amount: plannedSavings, colour: 'var(--part-savings)' },
      { name: 'Spent', amount: expenses, colour: 'var(--part-spent)' },
      amount < 0
        ? { name: 'Left', amount: 0, colour: 'var(--part-left)' }
        : { name: 'Left to spend', amount, colour: 'var(--part-left)' },
    ];
  });
}
