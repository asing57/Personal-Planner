import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { rupees } from '../../core/money/money';
import { Mood, MOODS } from '../../data/models';
import { PlannerStore } from '../../state/planner-store';
import { BillRow } from '../../ui/bill-row';
import { KiteScene } from '../../ui/kite-scene';
import { DayPipe, MoneyPipe } from '../../ui/pipes';
import { Sheet } from '../../ui/sheet';
import { SumBreakdown } from '../../ui/sum-breakdown';
import { TaskRow } from '../../ui/task-row';

@Component({
  selector: 'app-today',
  imports: [BillRow, DayPipe, KiteScene, MoneyPipe, RouterLink, Sheet, SumBreakdown, TaskRow],
  templateUrl: './today.html',
})
export class Today {
  protected readonly store = inject(PlannerStore);
  protected readonly moods = MOODS;
  protected readonly showSum = signal(false);

  /** Rounded down to a whole rupee, so the daily figure never promises too much. */
  protected readonly perDay = computed(() => {
    const amount = this.store.safe()?.amount ?? 0;
    return Math.floor(amount / this.store.daysLeft() / rupees(1)) * rupees(1);
  });

  protected toggleHabit(event: Event, habitId: string): void {
    if (this.store.offline()) event.preventDefault();
    this.store.toggleHabit(habitId);
  }

  protected setMood(event: Event, mood: Mood): void {
    if (this.store.offline()) event.preventDefault();
    this.store.saveJournal({ mood });
  }
}
