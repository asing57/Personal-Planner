import { Component, inject, input } from '@angular/core';
import { Task } from '../data/models';
import { Editor } from '../state/editor';
import { PlannerStore } from '../state/planner-store';
import { EditButton } from './edit-button';

/** A task with a tick box. */
@Component({
  selector: 'app-task-row',
  imports: [EditButton],
  host: { class: 'flex items-center gap-3' },
  template: `
    @if (compact()) {
      <input
        type="checkbox"
        class="check"
        [attr.aria-label]="task().title"
        [checked]="task().done"
        (click)="toggle($event)"
      />
      <button
        type="button"
        class="min-h-11 min-w-0 flex-1 py-2 text-left leading-snug hover:underline"
        style="overflow-wrap: anywhere"
        [class]="task().done ? 'text-soft line-through' : ''"
        [attr.aria-label]="'Edit ' + task().title"
        (click)="editor.open({ kind: 'tasks', id: task().id })"
      >
        {{ task().title }}
      </button>
    } @else {
      <label class="check-row">
        <input type="checkbox" class="check" [checked]="task().done" (click)="toggle($event)" />
        <span [class]="task().done ? 'text-soft line-through' : ''">{{ task().title }}</span>
      </label>
      @if (editable()) {
        <app-edit [target]="{ kind: 'tasks', id: task().id }" [name]="task().title" />
      }
    }
  `,
})
export class TaskRow {
  readonly task = input.required<Task>();
  readonly editable = input(true);
  /** For narrow columns: the title itself opens the editor. */
  readonly compact = input(false);
  protected readonly editor = inject(Editor);
  private readonly store = inject(PlannerStore);

  protected toggle(event: Event): void {
    if (this.store.offline()) event.preventDefault();
    this.store.toggleTask(this.task().id);
  }
}
