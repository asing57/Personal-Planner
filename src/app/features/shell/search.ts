import { Component, computed, effect, inject, model, signal } from '@angular/core';
import { Router } from '@angular/router';
import { formatDate, startOfWeek } from '../../core/dates/dates';
import { Findable, search } from '../../core/search/search';
import { Editor, EditTarget } from '../../state/editor';
import { LifeKind, LifeStore } from '../../state/life-store';
import { PlannerStore } from '../../state/planner-store';
import { WealthStore } from '../../state/wealth-store';
import { MoneyPipe, RelativePipe } from '../../ui/pipes';
import { Sheet } from '../../ui/sheet';

interface Found extends Findable {
  /** What sort of thing it is, in words. */
  label: string;
  amount?: number;
  go: string;
  edit?: EditTarget;
}

@Component({
  selector: 'app-search',
  imports: [MoneyPipe, RelativePipe, Sheet],
  template: `
    <app-sheet heading="Search your plan" [(open)]="open">
      <label class="grid gap-1.5 font-semibold">
        What are you looking for?
        <input
          type="search"
          class="field text-lg font-normal"
          autofocus
          autocomplete="off"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </label>
      <p class="mt-3 text-soft" role="status">
        @if (!query().trim()) {
          Search everything: tasks, habits, notes, people, chores, your journal and more.
        } @else if (!results().length) {
          Nothing matches “{{ query().trim() }}”. Try one shorter word.
        } @else {
          {{ results().length }} {{ results().length === 1 ? 'result' : 'results' }}
        }
      </p>
      <ul class="rows mt-1">
        @for (item of results(); track item.kind + item.id) {
          <li>
            <button
              type="button"
              class="flex min-h-14 w-full items-center gap-4 py-2 text-left hover:text-firozi"
              (click)="show(item)"
            >
              <span class="min-w-0 flex-1" style="overflow-wrap: anywhere">
                <span class="block font-[650]">{{ item.title }}</span>
                <span class="block text-[0.9375rem] text-soft"
                  >{{ item.label }}{{ item.date ? ', ' + (item.date | relative) : '' }}</span
                >
              </span>
              @if (item.amount) {
                <span class="font-[650]">{{ item.amount | money }}</span>
              }
            </button>
          </li>
        }
      </ul>
    </app-sheet>
  `,
})
export class Search {
  readonly open = model(false);
  protected readonly query = signal('');
  private readonly store = inject(PlannerStore);
  private readonly life = inject(LifeStore);
  private readonly wealth = inject(WealthStore);
  private readonly router = inject(Router);
  private readonly editor = inject(Editor);

  private readonly everything = computed<Found[]>(() => {
    const { store, life } = this;
    const list = (kind: LifeKind, id: string): EditTarget => ({ kind: 'life', list: kind, id });
    return [
      ...store.tasks().map(({ id, title, date, done }): Found => ({
        kind: 'task',
        id,
        title,
        date,
        label: done ? 'Task, done' : 'Task',
        go: 'week',
        edit: { kind: 'tasks', id },
      })),
      ...store.events().map(({ id, title, date }): Found => ({
        kind: 'event',
        id,
        title,
        date,
        label: 'Event',
        go: 'week',
        edit: { kind: 'events', id },
      })),
      ...store.bills().map(({ id, name, kind, amount, dueDay }): Found => ({
        kind: 'bill',
        id,
        title: name,
        extra: kind,
        label: `${kind}, due on day ${dueDay} of each month`,
        amount,
        go: 'money',
        edit: { kind: 'bills', id },
      })),
      ...store.expenses().map(({ id, note, category, amount, date }): Found => ({
        kind: 'expense',
        id,
        title: note,
        extra: category,
        date,
        label: `Expense, ${category}`,
        amount,
        go: 'money',
        edit: { kind: 'expenses', id },
      })),
      ...store.habits().map(({ id, name }): Found => ({
        kind: 'habit',
        id,
        title: name,
        label: 'Habit',
        go: 'habits',
        edit: { kind: 'habits', id },
      })),
      ...store.goals().flatMap((goal): Found[] => [
        { kind: 'goal', id: goal.id, title: goal.name, label: 'Goal', go: 'goals' },
        ...goal.steps.map((step) => ({
          kind: 'step',
          id: step.id,
          title: step.title,
          label: `Step of ${goal.name}`,
          go: 'goals',
        })),
      ]),
      ...store
        .journal()
        .filter((entry) => entry.text)
        .map((entry): Found => ({
          kind: 'journal',
          id: entry.date,
          title: entry.text,
          label: `Journal, ${formatDate(entry.date)}${entry.mood ? `, ${entry.mood}` : ''}`,
          go: 'journal',
        })),
      ...life.notes().map(({ id, title, text }): Found => ({
        kind: 'note',
        id,
        title,
        extra: text,
        label: 'Note',
        go: 'notes',
        edit: list('notes', id),
      })),
      ...life.people().map(({ id, name, relation }): Found => ({
        kind: 'person',
        id,
        title: name,
        extra: relation,
        label: relation || 'Person',
        go: 'people',
        edit: list('people', id),
      })),
      ...life.chores().map(({ id, title }): Found => ({
        kind: 'chore',
        id,
        title,
        label: 'Chore',
        go: 'home',
        edit: list('chores', id),
      })),
      ...life.renewals().map(({ id, title, date }): Found => ({
        kind: 'renewal',
        id,
        title,
        date,
        label: 'Runs out',
        go: 'home',
        edit: list('renewals', id),
      })),
      ...life.shopping().map(({ id, title, aisle }): Found => ({
        kind: 'shopping',
        id,
        title,
        extra: aisle,
        label: 'Shopping list',
        go: 'meals',
        edit: list('shopping', id),
      })),
      ...this.wealth.all().map(({ id, name, type, provider, value, closed }): Found => ({
        kind: 'holding',
        id,
        title: name,
        extra: `${type} ${provider}`,
        label: closed ? `${type}, closed` : type,
        amount: value,
        go: 'money/own',
        edit: { kind: 'holding', id },
      })),
      ...life.shelf().map(({ id, title, by, kind }): Found => ({
        kind: 'shelf',
        id,
        title,
        extra: by,
        label: kind,
        go: 'library',
        edit: list('shelf', id),
      })),
    ];
  });
  protected readonly results = computed(() => search(this.everything(), this.query()));

  constructor() {
    effect(() => {
      if (this.open()) this.query.set('');
    });
  }

  protected show(item: Found): void {
    this.open.set(false);
    const week = item.go === 'week' && item.date ? { week: startOfWeek(item.date) } : {};
    void this.router
      .navigate([`/${item.go}`], { queryParams: week })
      .then(() => item.edit && this.editor.open(item.edit));
  }
}
