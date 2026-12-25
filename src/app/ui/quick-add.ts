import { Component, computed, effect, inject, model, signal } from '@angular/core';
import { parseRupees } from '../core/money/money';
import { CATEGORIES, Category } from '../data/models';
import { PlannerStore } from '../state/planner-store';
import { Sheet } from './sheet';

@Component({
  selector: 'app-quick-add',
  imports: [Sheet],
  template: `
    <app-sheet heading="Add to your plan" [(open)]="open">
      <form class="grid gap-4" novalidate (submit)="save($event)">
        <fieldset class="flex gap-2">
          <legend class="mb-1.5 font-semibold">What are you adding?</legend>
          @for (option of kinds; track option) {
            <label class="choice">
              <input
                type="radio"
                class="sr-only"
                name="kind"
                [value]="option"
                [checked]="kind() === option"
                (change)="kind.set(option)"
              />
              {{ option }}
            </label>
          }
        </fieldset>
        <label class="grid gap-1.5 font-semibold">
          {{ kind() === 'Task' ? 'What needs doing?' : 'What was it for?' }}
          <input
            class="field font-normal"
            autofocus
            [value]="text()"
            (input)="text.set($any($event.target).value)"
          />
        </label>
        @if (kind() === 'Task') {
          <label class="grid gap-1.5 font-semibold">
            Day
            <input
              type="date"
              class="field font-normal"
              [value]="date()"
              (input)="date.set($any($event.target).value)"
            />
          </label>
        } @else {
          <div class="grid grid-cols-2 gap-3">
            <label class="grid gap-1.5 font-semibold">
              Amount in ₹
              <input
                class="field font-normal"
                inputmode="decimal"
                [value]="amount()"
                (input)="amount.set($any($event.target).value)"
              />
            </label>
            <label class="grid gap-1.5 font-semibold">
              Category
              <select class="field font-normal" (change)="category.set($any($event.target).value)">
                @for (option of categories; track option) {
                  <option [selected]="option === category()">{{ option }}</option>
                }
              </select>
            </label>
          </div>
        }
        <p class="text-rani" role="alert">{{ tried() ? problem() : '' }}</p>
        <button class="btn justify-self-start">Add {{ kind().toLowerCase() }}</button>
      </form>
    </app-sheet>
  `,
})
export class QuickAdd {
  readonly open = model(false);
  private readonly store = inject(PlannerStore);

  protected readonly kinds = ['Task', 'Expense'] as const;
  protected readonly categories = CATEGORIES;
  protected readonly kind = signal<(typeof this.kinds)[number]>('Task');
  protected readonly text = signal('');
  protected readonly date = signal('');
  protected readonly amount = signal('');
  protected readonly category = signal<Category>('Food');
  protected readonly tried = signal(false);
  protected readonly problem = computed(() => {
    if (this.kind() === 'Expense' && parseRupees(this.amount()) === null) {
      return 'Enter an amount above zero, such as 450.';
    }
    if (!this.text().trim()) return 'Write a few words so you can recognise it later.';
    return this.kind() === 'Task' && !this.date() ? 'Choose a day.' : '';
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      this.text.set('');
      this.amount.set('');
      this.tried.set(false);
      this.date.set(this.store.today());
    });
  }

  protected save(event: Event): void {
    event.preventDefault();
    this.tried.set(true);
    if (this.problem()) return;
    const text = this.text().trim();
    if (this.kind() === 'Task') this.store.addTask(text, this.date());
    else this.store.addExpense(text, parseRupees(this.amount())!, this.category());
    if (!this.store.offline()) this.open.set(false);
  }
}
