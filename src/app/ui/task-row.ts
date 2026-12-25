import { Component, inject, input } from '@angular/core';
import { Task } from '../data/models';
import { PlannerStore } from '../state/planner-store';

/** A task with a tick box, and a Remove button where there is room. */
@Component({
  selector: 'app-task-row',
  host: { class: 'flex items-center gap-2' },
  template: `
    <label class="check-row">
      <input type="checkbox" class="check" [checked]="task().done" (click)="toggle($event)" />
      <span [class]="task().done ? 'text-soft line-through' : ''">{{ task().title }}</span>
    </label>
    @if (removable()) {
      <button
        type="button"
        class="text-btn text-[0.9375rem]"
        [attr.aria-label]="'Remove ' + task().title"
        (click)="store.remove('tasks', task().id, task().title)"
      >
        Remove
      </button>
    }
  `,
})
export class TaskRow {
  readonly task = input.required<Task>();
  readonly removable = input(false);
  protected readonly store = inject(PlannerStore);

  protected toggle(event: Event): void {
    if (this.store.offline()) event.preventDefault();
    this.store.toggleTask(this.task().id);
  }
}
