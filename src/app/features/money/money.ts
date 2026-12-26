import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Editor } from '../../state/editor';
import { PlannerStore } from '../../state/planner-store';
import { BillRow } from '../../ui/bill-row';
import { EditButton } from '../../ui/edit-button';
import { PayStrip } from '../../ui/pay-strip';
import { MoneyHead } from '../../ui/money-head';
import { MoneyPipe, RelativePipe } from '../../ui/pipes';
import { WealthStore } from '../../state/wealth-store';
import { StringMeter } from '../../ui/string-meter';
import { SumBreakdown } from '../../ui/sum-breakdown';
import { CycleString } from './cycle-string';

@Component({
  selector: 'app-money',
  imports: [
    MoneyHead,
    BillRow,
    CycleString,
    EditButton,
    MoneyPipe,
    PayStrip,
    RelativePipe,
    RouterLink,
    StringMeter,
    SumBreakdown,
  ],
  templateUrl: './money.html',
})
export class Money {
  protected readonly store = inject(PlannerStore);
  protected readonly editor = inject(Editor);
  private readonly wealth = inject(WealthStore);
  /** Bills that exist but are not due in this cycle. */
  protected readonly laterBills = computed(() =>
    this.store
      .bills()
      .filter((bill) => !this.store.billsThisCycle().some((due) => due.bill.id === bill.id)),
  );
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
      .flatMap(({ id, name, savings }) =>
        savings ? [{ id, name, ...savings, saved: savings.saved + this.wealth.forGoal(id) }] : [],
      ),
  );
  /** The part of planned savings that no goal has claimed. */
  protected readonly unassigned = computed(
    () =>
      (this.store.pay()?.plannedSavings ?? 0) -
      this.savingGoals().reduce((sum, goal) => sum + goal.monthly, 0),
  );
}
