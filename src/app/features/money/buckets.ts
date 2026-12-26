import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import {
  BucketPlan, BUCKETS, bucketTargets, buildUp, FIRST_YEAR, LAST_YEAR, monthsCovered, newPlan,
  replay,
} from '../../core/money/buckets'; // prettier-ignore
import { LucideChevronDown } from '@lucide/angular';
import { BucketNumber, valueOf } from '../../core/money/holdings';
import { rupees } from '../../core/money/money';
import { Editor } from '../../state/editor';
import { PlannerStore } from '../../state/planner-store';
import { WealthStore } from '../../state/wealth-store';
import { MoneyHead } from '../../ui/money-head';
import { NumberField } from '../../ui/number-field';
import { MoneyPipe } from '../../ui/pipes';
import { Bucket } from './bucket';

/** The person's own numbers, in rupees while they are being changed. */
const formOf = (plan: BucketPlan) => ({
  ...plan,
  monthly: plan.monthly / 100,
  contribution: plan.contribution / 100,
});
/** Ten crore a month. */
const MOST = 100_000_000;

@Component({
  selector: 'app-buckets',
  imports: [Bucket, LucideChevronDown, MoneyHead, MoneyPipe, NgTemplateOutlet, NumberField],
  templateUrl: './buckets.html',
})
export class Buckets {
  protected readonly store = inject(PlannerStore);
  protected readonly wealth = inject(WealthStore);
  protected readonly editor = inject(Editor);
  protected readonly parts = BUCKETS;
  protected readonly most = MOST;
  protected readonly firstYear = FIRST_YEAR;
  protected readonly lastYear = LAST_YEAR;

  protected readonly plan = this.wealth.plan;
  /** Bills and spending of this salary cycle, as a first idea of the monthly amount. */
  private readonly suggested = computed(() => {
    const safe = this.store.safe();
    return safe ? Math.round((safe.fixedPayments + safe.expenses) / 100_000) * 100_000 : 0;
  });
  protected readonly form = linkedSignal(() => formOf(this.plan() ?? newPlan(this.suggested())));

  protected readonly targets = computed(() => {
    const plan = this.plan();
    return plan ? bucketTargets(plan.monthly, plan.multiple) : [0, 0, 0, 0];
  });
  protected readonly goal = computed(() => this.targets().reduce((a, b) => a + b, 0));
  protected readonly have = computed(() => this.wealth.funds().reduce((a, b) => a + b, 0));
  protected readonly gap = computed(() => Math.max(0, this.goal() - this.have()));
  protected readonly sum = computed(() => {
    const plan = this.plan();
    return plan && buildUp(plan, this.have());
  });
  protected readonly covered = computed(() => {
    const months = monthsCovered(this.wealth.funds(), this.plan()?.monthly ?? 0);
    return months.toLocaleString('en-IN', { maximumFractionDigits: 1 });
  });
  /** The first bucket that still holds something is the one to spend from. */
  protected readonly spendFrom = computed(() => this.wealth.funds().findIndex((fund) => fund > 0));
  protected readonly lowSafety = computed(
    () => this.wealth.funds()[0] < (this.plan()?.monthly ?? 0) * 12,
  );
  /** Holdings that are free for a bucket. Those for a goal are listed as such. */
  protected readonly free = computed(() => this.wealth.open().filter((item) => !item.goalId));
  protected readonly forGoals = computed(() =>
    valueOf(this.wealth.open().filter((item) => item.goalId)),
  );

  // Looking back. Not saved.
  protected readonly from = signal(FIRST_YEAR);
  protected readonly length = signal(LAST_YEAR - FIRST_YEAR + 1);
  protected readonly prices = signal(6);
  protected readonly debt = signal(6);
  protected readonly past = computed(() => {
    const plan = this.plan();
    if (!plan) return null;
    const inflation = this.prices();
    return replay({ ...plan, inflation }, this.from(), this.length(), this.debt());
  });
  protected readonly longest = computed(() => LAST_YEAR - this.from() + 1);

  protected setFrom(year: number): void {
    this.from.set(year);
    this.length.update((length) => Math.min(length, LAST_YEAR - year + 1));
  }

  protected set(change: Partial<ReturnType<typeof formOf>>): void {
    this.form.update((form) => ({ ...form, ...change }));
  }

  protected save(event: Event): void {
    event.preventDefault();
    const box = event.target as HTMLFormElement;
    const wrong = box.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (wrong) return wrong.focus();
    const { monthly, contribution, ...rest } = this.form();
    if (monthly < 1)
      return this.store.notice.set({ text: 'Write what you spend in a month first.' });
    this.wealth.savePlan({
      ...rest,
      monthly: rupees(monthly),
      contribution: rupees(contribution),
    });
  }

  protected stage(stage: BucketPlan['stage']): void {
    this.wealth.savePlan({ ...this.plan()!, stage });
  }

  protected put(id: string, value: string): void {
    this.wealth.putInBucket(id, value ? (Number(value) as BucketNumber) : null);
  }
}
