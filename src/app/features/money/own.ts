import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideX } from '@lucide/angular';
import { agoText, dueText } from '../../core/life/dates';
import { formatDate, IsoDate } from '../../core/dates/dates';
import { Holding, isStale, Move } from '../../core/money/holdings';
import { Editor } from '../../state/editor';
import { PlannerStore } from '../../state/planner-store';
import { WealthStore } from '../../state/wealth-store';
import { EditButton } from '../../ui/edit-button';
import { MoneyHead } from '../../ui/money-head';
import { MoneyPipe } from '../../ui/pipes';

const LATEST = 5;
const percent = (value: number): string =>
  `${Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`;

@Component({
  selector: 'app-own',
  imports: [EditButton, LucideX, MoneyHead, MoneyPipe, NgTemplateOutlet, RouterLink],
  templateUrl: './own.html',
})
export class Own {
  protected readonly store = inject(PlannerStore);
  protected readonly wealth = inject(WealthStore);
  protected readonly editor = inject(Editor);
  protected readonly percent = percent;
  protected readonly abs = Math.abs;
  protected readonly latest = computed(() => this.wealth.moves().slice(0, LATEST));
  protected readonly older = computed(() => this.wealth.moves().slice(LATEST));

  /** Months of spending that cash and deposits would cover, once the spending is known. */
  protected readonly months = computed(() => {
    const plan = this.wealth.plan();
    const ready = this.wealth.ready();
    return plan && ready ? Math.floor((ready / plan.monthly) * 10) / 10 : null;
  });

  protected gain({ value, invested }: Holding): number | null {
    return invested === null ? null : value - invested;
  }

  /** The quiet second line of a holding: where it is, and anything worth knowing. */
  protected about(item: Holding): string {
    const today = this.store.today();
    const goal = item.goalId && this.store.goals().find(({ id }) => id === item.goalId)?.name;
    const text = [
      item.provider + (item.ending ? ` ending ${item.ending}` : ''),
      item.rate ? `${item.rate}% a year` : '',
      goal ? `for ${goal}` : item.bucket ? `bucket ${item.bucket}` : '',
      isStale(item, today) ? `value checked ${agoText(item.asOf, today).toLowerCase()}` : '',
    ]
      .filter(Boolean)
      .join(', ');
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /** The year is said only when it is not this one. */
  protected when(date: IsoDate): string {
    const year = date.slice(0, 4);
    return formatDate(date) + (year === this.store.today().slice(0, 4) ? '' : ` ${year}`);
  }

  protected due(item: Holding): string {
    const today = this.store.today();
    if (item.matures! < today) return `Matured ${agoText(item.matures!, today).toLowerCase()}`;
    return `Matures ${dueText(item.matures!, today).toLowerCase()}`;
  }

  protected nameOf(move: Move): string {
    return this.wealth.find(move.holdingId)?.name ?? '';
  }
}
