import { Component, computed, inject } from '@angular/core';
import { PlannerStore } from '../../state/planner-store';
import { BillRow } from '../../ui/bill-row';
import { MoneyPipe, RelativePipe } from '../../ui/pipes';
import { SumBreakdown } from '../../ui/sum-breakdown';
import { CycleString } from './cycle-string';

@Component({
  selector: 'app-money',
  imports: [BillRow, CycleString, MoneyPipe, RelativePipe, SumBreakdown],
  templateUrl: './money.html',
})
export class Money {
  protected readonly store = inject(PlannerStore);
  protected readonly unpaid = computed(() =>
    this.store.billsThisCycle().filter((due) => !due.paid),
  );
  protected readonly unpaidTotal = computed(() =>
    this.unpaid().reduce((total, due) => total + due.bill.amount, 0),
  );
  protected readonly largestCategory = computed(
    () => this.store.spendingByCategory()[0]?.amount ?? 0,
  );
  protected readonly savingGoals = computed(() =>
    this.store
      .goals()
      .flatMap(({ id, name, savings }) => (savings ? [{ id, name, ...savings }] : [])),
  );
  /** The part of planned savings that no goal has claimed. */
  protected readonly unassigned = computed(
    () =>
      (this.store.profile()?.plannedSavings ?? 0) -
      this.savingGoals().reduce((sum, goal) => sum + goal.monthly, 0),
  );
}
