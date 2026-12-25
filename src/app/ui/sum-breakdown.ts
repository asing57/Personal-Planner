import { Component, input } from '@angular/core';
import { SafeToSpend } from '../core/money/safe-to-spend';
import { MoneyPipe } from './pipes';

/** The full safe-to-spend sum, line by line. */
@Component({
  selector: 'app-sum-breakdown',
  imports: [MoneyPipe],
  template: `
    <dl class="rows">
      <div class="flex justify-between gap-4 py-2.5">
        <dt>Take-home pay this cycle</dt>
        <dd>{{ sum().takeHome | money }}</dd>
      </div>
      <div class="flex justify-between gap-4 py-2.5">
        <dt>
          Bills and EMIs due this cycle
          <span class="block text-[0.9375rem] text-soft"
            >Paid or unpaid, without card spending you already logged</span
          >
        </dt>
        <dd class="whitespace-nowrap">{{ -sum().fixedPayments | money }}</dd>
      </div>
      <div class="flex justify-between gap-4 py-2.5">
        <dt>Planned savings</dt>
        <dd>{{ -sum().plannedSavings | money }}</dd>
      </div>
      <div class="flex justify-between gap-4 py-2.5">
        <dt>Expenses you logged</dt>
        <dd>{{ -sum().expenses | money }}</dd>
      </div>
      <div
        class="flex justify-between gap-4 py-3 text-xl font-[650]"
        [class.text-rani]="sum().amount < 0"
      >
        <dt>{{ sum().amount < 0 ? 'Over by' : 'Safe to spend' }}</dt>
        <dd data-testid="sum-total">
          {{ (sum().amount < 0 ? -sum().amount : sum().amount) | money }}
        </dd>
      </div>
    </dl>
  `,
})
export class SumBreakdown {
  readonly sum = input.required<SafeToSpend>();
}
