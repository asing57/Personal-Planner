import { Component, computed, inject, input } from '@angular/core';
import { agoText, dueText, everyText } from '../core/life/dates';
import { Chore } from '../data/life';
import { LifeStore } from '../state/life-store';
import { PlannerStore } from '../state/planner-store';
import { EditButton } from './edit-button';

/** A chore that comes back. Ticking it starts the wait for the next time. */
@Component({
  selector: 'app-chore-row',
  imports: [EditButton],
  host: { class: 'flex items-center gap-3' },
  template: `
    @let item = chore();
    <label class="check-row">
      <input type="checkbox" class="check" [checked]="item.doneToday" (click)="toggle($event)" />
      <span class="min-w-0 flex-1">
        <span [class]="item.doneToday ? 'text-soft line-through' : ''">{{ item.title }}</span>
        <span
          class="block text-[0.9375rem]"
          [class]="!item.doneToday && item.due < store.today() ? 'text-rani' : 'text-soft'"
          >{{ detail() }}</span
        >
      </span>
    </label>
    @if (editable()) {
      <app-edit [target]="{ kind: 'life', list: 'chores', id: item.id }" [name]="item.title" />
    }
  `,
})
export class ChoreRow {
  readonly chore = input.required<Chore & { due: string; doneToday: boolean }>();
  readonly editable = input(false);
  protected readonly store = inject(PlannerStore);
  private readonly life = inject(LifeStore);

  protected readonly detail = computed(() => {
    const { due, doneToday, every, last } = this.chore();
    const today = this.store.today();
    if (doneToday) return `Done today, next ${dueText(due, today).toLowerCase()}`;
    const when = dueText(due, today);
    if (!this.editable()) return when === 'Today' ? everyText(every) : when;
    return `${when}. ${everyText(every)}${last ? `, last ${agoText(last, today).toLowerCase()}` : ''}`;
  });

  protected toggle(event: Event): void {
    if (this.store.offline()) event.preventDefault();
    this.life.toggleChore(this.chore().id);
  }
}
