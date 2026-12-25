import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { daysBetween, IsoDate, startOfWeek, weekday } from '../../core/dates/dates';
import { rupees } from '../../core/money/money';
import { MAX_HABITS, Mood, MOODS } from '../../data/models';
import { Appearance } from '../../state/appearance';
import { Editor } from '../../state/editor';
import { PlannerStore } from '../../state/planner-store';
import { BillRow } from '../../ui/bill-row';
import { EditButton } from '../../ui/edit-button';
import { HabitTile } from '../../ui/habit-tile';
import { DayPipe, MoneyPipe } from '../../ui/pipes';
import { RooftopScene } from '../../ui/rooftop-scene';
import { Sheet } from '../../ui/sheet';
import { SumBreakdown } from '../../ui/sum-breakdown';
import { TaskRow } from '../../ui/task-row';

@Component({
  selector: 'app-today',
  imports: [
    BillRow,
    DayPipe,
    EditButton,
    HabitTile,
    MoneyPipe,
    RooftopScene,
    RouterLink,
    Sheet,
    SumBreakdown,
    TaskRow,
  ],
  templateUrl: './today.html',
})
export class Today {
  protected readonly store = inject(PlannerStore);
  protected readonly appearance = inject(Appearance);
  protected readonly editor = inject(Editor);
  protected readonly moods = MOODS;
  protected readonly maxHabits = MAX_HABITS;
  protected readonly showSum = signal(false);

  /** Rounded down to a whole rupee, so the daily figure never promises too much. */
  protected readonly perDay = computed(() => {
    const amount = this.store.safe()?.amount ?? 0;
    return Math.floor(amount / this.store.daysLeft() / rupees(1)) * rupees(1);
  });

  protected readonly reviewDue = computed(() => {
    const today = this.store.today();
    return (
      weekday(today) === 0 &&
      !this.store.isEmpty() &&
      !this.store.reviewedWeeks().includes(startOfWeek(today))
    );
  });

  /** The last few lines, so writing one feels worth it. */
  protected readonly recentJournal = computed(() =>
    this.store
      .journal()
      .filter((entry) => entry.text && entry.date < this.store.today())
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 3),
  );

  protected when(date: IsoDate): string {
    const days = daysBetween(this.store.today(), date);
    if (days < 0) return days === -1 ? '1 day late' : `${-days} days late`;
    if (days === 0) return 'Due today';
    return days === 1 ? 'Due tomorrow' : `Due in ${days} days`;
  }

  protected moveLeft(): void {
    this.store.moveToToday(this.store.leftTasks().map((task) => task.id));
  }

  protected setMood(event: Event, mood: Mood): void {
    if (this.store.offline()) event.preventDefault();
    this.store.saveJournal({ mood });
  }
}
