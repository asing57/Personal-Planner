import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Goal, MAX_GOALS } from '../../data/models';
import { Editor } from '../../state/editor';
import { PlannerStore } from '../../state/planner-store';
import { WealthStore } from '../../state/wealth-store';
import { EditButton } from '../../ui/edit-button';
import { PageHead } from '../../ui/page-head';
import { MoneyPipe } from '../../ui/pipes';
import { StringMeter } from '../../ui/string-meter';

@Component({
  selector: 'app-goals',
  imports: [PageHead, EditButton, MoneyPipe, RouterLink, StringMeter],
  templateUrl: './goals.html',
})
export class Goals {
  protected readonly store = inject(PlannerStore);
  protected readonly editor = inject(Editor);
  protected readonly wealth = inject(WealthStore);
  protected readonly most = MAX_GOALS;

  /** The main goal takes the full width, and so does a last one that would stand alone. */
  protected wide(first: boolean, last: boolean): boolean {
    return first || (last && this.store.goals().length % 2 === 0);
  }

  protected stepsDone(goal: Goal): number {
    return goal.steps.filter((step) => step.done).length;
  }

  /** What was written down as saved, and the worth of holdings meant for this goal. */
  protected savingsOf(goal: Goal): Goal['savings'] {
    const { savings, id } = goal;
    return savings && { ...savings, saved: savings.saved + this.wealth.forGoal(id) };
  }

  /** Simple division, without interest or promises. */
  protected finishText({ monthly, saved, target }: NonNullable<Goal['savings']>): string {
    if (saved >= target) return '. You have the full amount.';
    if (!monthly) return '';
    const months = Math.ceil((target - saved) / monthly);
    return `, so ${months} more ${months === 1 ? 'month' : 'months'} at this pace`;
  }

  protected toggleStep(event: Event, goalId: string, stepId: string): void {
    if (this.store.offline()) event.preventDefault();
    this.store.toggleStep(goalId, stepId);
  }
}
