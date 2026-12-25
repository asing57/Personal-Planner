import { Component, inject, input } from '@angular/core';
import { BillDue, PlannerStore } from '../state/planner-store';
import { MoneyPipe, RelativePipe } from './pipes';

/** A bill with a tick box for paid. */
@Component({
  selector: 'app-bill-row',
  host: { class: 'block' },
  imports: [MoneyPipe, RelativePipe],
  template: `
    @let item = due();
    <label class="check-row">
      <input type="checkbox" class="check" [checked]="item.paid" (click)="toggle($event)" />
      <span class="min-w-0 flex-1">
        {{ item.bill.name }}
        <span class="block text-[0.9375rem]" [class]="item.overdue ? 'text-rani' : 'text-soft'">
          {{ item.paid ? 'Paid, was due' : item.overdue ? 'Overdue since' : 'Due' }}
          {{ item.dueDate | relative }}
        </span>
        @if (item.bill.alreadyLogged) {
          <span class="block text-[0.9375rem] text-soft">
            {{ item.bill.alreadyLogged | money }} already logged, so
            {{ item.remainder | money }} counts now
          </span>
        }
      </span>
      <span class="font-semibold">{{ item.bill.amount | money }}</span>
    </label>
  `,
})
export class BillRow {
  readonly due = input.required<BillDue>();
  private readonly store = inject(PlannerStore);

  protected toggle(event: Event): void {
    if (this.store.offline()) event.preventDefault();
    this.store.toggleBill(this.due());
  }
}
