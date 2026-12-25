import { Component, inject } from '@angular/core';
import { Goal } from '../../data/models';
import { PlannerStore } from '../../state/planner-store';
import { MoneyPipe } from '../../ui/pipes';

@Component({
  selector: 'app-goals',
  imports: [MoneyPipe],
  templateUrl: './goals.html',
})
export class Goals {
  protected readonly store = inject(PlannerStore);

  protected stepsDone(goal: Goal): number {
    return goal.steps.filter((step) => step.done).length;
  }

  protected percent(value: number, target: number): number {
    return target ? Math.min(100, (value / target) * 100) : 0;
  }

  protected toggleStep(event: Event, goalId: string, stepId: string): void {
    if (this.store.offline()) event.preventDefault();
    this.store.toggleStep(goalId, stepId);
  }
}
