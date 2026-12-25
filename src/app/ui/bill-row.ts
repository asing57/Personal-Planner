import { Component, inject, input } from '@angular/core';
import { BillDue, PlannerStore } from '../state/planner-store';
import { EditButton } from './edit-button';
import { MoneyPipe, RelativePipe } from './pipes';

/** A bill with a tick box for paid. */
@Component({
  selector: 'app-bill-row',
  host: { class: 'flex items-center gap-3' },
  imports: [EditButton, MoneyPipe, RelativePipe],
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
        @if (item.alreadyLogged) {
          <span class="block text-[0.9375rem] text-soft">
            {{ item.alreadyLogged | money }} already logged, so {{ item.remainder | money }} counts
            now
          </span>
        }
      </span>
      @if (amount()) {
        <span class="font-medium">{{ item.bill.amount | money }}</span>
      }
    </label>
    @if (editable()) {
      <app-edit [target]="{ kind: 'bills', id: item.bill.id }" [name]="item.bill.name" />
    }
  `,
})
export class BillRow {
  readonly due = input.required<BillDue>();
  readonly editable = input(false);
  /** Off where the amount already stands beside it. */
  readonly amount = input(true);
  private readonly store = inject(PlannerStore);

  protected toggle(event: Event): void {
    if (this.store.offline()) event.preventDefault();
    this.store.toggleBill(this.due());
  }
}
