import { Component, computed, inject, linkedSignal } from '@angular/core';
import { formatPaise, Paise, parseRupees } from '../../core/money/money';
import { Draft, draftProblem } from '../../core/quick-add/draft';
import { Entry, newEntry } from '../../core/quick-add/entry';
import { Goal, GoalStep, Habit } from '../../data/models';
import { Editor, EditTarget } from '../../state/editor';
import { PlannerStore } from '../../state/planner-store';
import { DraftFields } from '../../ui/draft-fields';
import { Sheet } from '../../ui/sheet';

const DAYS = [
  { day: 1, name: 'Mon' },
  { day: 2, name: 'Tue' },
  { day: 3, name: 'Wed' },
  { day: 4, name: 'Thu' },
  { day: 5, name: 'Fri' },
  { day: 6, name: 'Sat' },
  { day: 0, name: 'Sun' },
];
const text = (amount: Paise | undefined): string => (amount ? formatPaise(amount).slice(1) : '');
/** Empty means zero. Null means it is not an amount. */
const read = (value: string): Paise | null => (/^\s*0*\s*$/.test(value) ? 0 : parseRupees(value));

/** The dialogs for changing something that already exists, and for new habits and goals. */
@Component({
  selector: 'app-editors',
  imports: [DraftFields, Sheet],
  template: `
    <app-sheet [heading]="heading()" [open]="!!target()" (openChange)="$event || editor.close()">
      @switch (target()?.kind) {
        @case ('habits') {
          <form class="grid gap-5" novalidate (submit)="saveHabit($event)">
            <label class="grid gap-1.5 font-semibold">
              Habit
              <input
                class="field font-normal"
                autofocus
                maxlength="80"
                placeholder="For example: Walk after dinner"
                [value]="habit().name"
                (input)="habit.set({ ...habit(), name: $any($event.target).value })"
              />
            </label>
            <fieldset>
              <legend class="font-semibold">Rest days</legend>
              <p class="mb-2 text-soft">A rest day never breaks the days in a row.</p>
              <div class="flex flex-wrap gap-2">
                @for (option of days; track option.day) {
                  <label class="choice">
                    <input
                      type="checkbox"
                      class="sr-only"
                      [checked]="habit().restDays.includes(option.day)"
                      (change)="toggleRest(option.day)"
                    />
                    {{ option.name }}
                  </label>
                }
              </div>
            </fieldset>
            <fieldset>
              <legend class="font-semibold">Count it</legend>
              <p class="mb-2 text-soft">
                For habits with a number, such as 8 glasses. Leave empty for a simple tick.
              </p>
              <div class="grid max-w-sm grid-cols-2 gap-3">
                <label class="grid gap-1.5 font-semibold">
                  How many
                  <input
                    class="field font-normal"
                    inputmode="numeric"
                    maxlength="5"
                    [value]="habit().target ?? ''"
                    (input)="setTarget($any($event.target).value)"
                  />
                </label>
                <label class="grid gap-1.5 font-semibold">
                  Of what
                  <input
                    class="field font-normal"
                    maxlength="20"
                    placeholder="glasses"
                    [value]="habit().unit ?? ''"
                    (input)="habit.set({ ...habit(), unit: $any($event.target).value })"
                  />
                </label>
              </div>
            </fieldset>
            <p class="text-rani" role="alert">{{ problem() }}</p>
            <div class="sheet-actions">
              <button class="btn">Save habit</button>
              @if (exists()) {
                <button type="button" class="text-btn !text-rani" (click)="remove(habit().name)">
                  Remove habit
                </button>
              }
            </div>
          </form>
        }
        @case ('goals') {
          <form class="grid gap-5" novalidate (submit)="saveGoal($event)">
            <label class="grid gap-1.5 font-semibold">
              Goal
              <input
                class="field font-normal"
                autofocus
                maxlength="120"
                placeholder="For example: Emergency fund"
                [value]="goal().name"
                (input)="set({ name: $any($event.target).value })"
              />
            </label>
            <fieldset>
              <legend class="font-semibold">Money for this goal</legend>
              <p class="mb-2 text-soft">Leave these empty when the goal is not about money.</p>
              <div class="grid grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))] gap-3">
                @for (field of moneyFields; track field.key) {
                  <label class="grid content-start gap-1.5 font-semibold">
                    {{ field.label }}
                    <input
                      class="field font-normal"
                      inputmode="decimal"
                      [value]="goal()[field.key]"
                      (input)="setMoney(field.key, $any($event.target).value)"
                    />
                  </label>
                }
              </div>
            </fieldset>
            @if (store.habits().length) {
              <div class="grid grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))] gap-3">
                <label class="grid content-start gap-1.5 font-semibold">
                  Linked habit
                  <select
                    class="field font-normal"
                    (change)="set({ habitId: $any($event.target).value })"
                  >
                    <option value="" [selected]="!goal().habitId">None</option>
                    @for (option of store.habits(); track option.id) {
                      <option [value]="option.id" [selected]="option.id === goal().habitId">
                        {{ option.name }}
                      </option>
                    }
                  </select>
                </label>
                @if (goal().habitId) {
                  <label class="grid content-start gap-1.5 font-semibold">
                    How many times in all
                    <input
                      class="field font-normal"
                      inputmode="numeric"
                      placeholder="150"
                      [value]="goal().habitTarget"
                      (input)="set({ habitTarget: $any($event.target).value })"
                    />
                  </label>
                }
              </div>
            }
            <fieldset class="grid gap-2">
              <legend class="mb-1.5 font-semibold">Steps</legend>
              @for (step of goal().steps; track step.id; let i = $index) {
                <div class="flex items-center gap-3">
                  <input
                    class="field"
                    maxlength="200"
                    [attr.aria-label]="'Step ' + (i + 1)"
                    [value]="step.title"
                    (input)="renameStep(step.id, $any($event.target).value)"
                  />
                  <button
                    type="button"
                    class="text-btn"
                    [attr.aria-label]="'Remove step ' + (i + 1)"
                    (click)="dropStep(step.id)"
                  >
                    Remove
                  </button>
                </div>
              }
              @if (goal().steps.length < 50) {
                <button type="button" class="text-btn justify-self-start" (click)="addStep()">
                  Add a step
                </button>
              }
            </fieldset>
            <p class="text-rani" role="alert">{{ problem() }}</p>
            <div class="sheet-actions">
              <button class="btn">Save goal</button>
              @if (exists()) {
                <button type="button" class="text-btn !text-rani" (click)="remove(goal().name)">
                  Remove goal
                </button>
              }
            </div>
          </form>
        }
        @case ('pay') {
          <form class="grid gap-5" novalidate (submit)="savePay($event)">
            <p class="text-soft">
              For a month with a bonus, a deduction or a different savings plan. Your usual pay
              stays the same in Settings.
            </p>
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="grid content-start gap-1.5 font-semibold">
                Take-home pay this cycle in ₹
                <input
                  class="field font-normal"
                  autofocus
                  inputmode="decimal"
                  [value]="pay().takeHome"
                  (input)="pay.set({ ...pay(), takeHome: $any($event.target).value })"
                />
              </label>
              <label class="grid content-start gap-1.5 font-semibold">
                Planned savings this cycle in ₹
                <input
                  class="field font-normal"
                  inputmode="decimal"
                  [value]="pay().savings"
                  (input)="pay.set({ ...pay(), savings: $any($event.target).value })"
                />
              </label>
            </div>
            <p class="text-rani" role="alert">{{ problem() }}</p>
            <div class="sheet-actions"><button class="btn">Save for this cycle</button></div>
          </form>
        }
        @default {
          @if (entry(); as current) {
            <form class="grid gap-4" novalidate (submit)="saveEntry($event)">
              <app-draft-fields
                [entry]="current"
                (entryChange)="entry.set($event)"
                [today]="store.today()"
                [lockKind]="true"
              />
              <p class="text-rani" role="alert">{{ problem() }}</p>
              <div class="sheet-actions">
                <button class="btn">Save changes</button>
                <button
                  type="button"
                  class="text-btn !text-rani"
                  (click)="remove(current.draft.title)"
                >
                  Remove
                </button>
              </div>
            </form>
          }
        }
      }
    </app-sheet>
  `,
})
export class Editors {
  protected readonly editor = inject(Editor);
  protected readonly store = inject(PlannerStore);
  /** Daily life and what is owned have dialogs of their own. */
  protected readonly target = computed(() => {
    const target = this.editor.target();
    if (target?.kind === 'life' || target?.kind === 'holding' || target?.kind === 'move')
      return null;
    return target;
  });
  protected readonly days = DAYS;
  protected readonly moneyFields = [
    { key: 'target', label: 'Amount needed in ₹' },
    { key: 'saved', label: 'Saved so far in ₹' },
    { key: 'monthly', label: 'Each month in ₹' },
  ] as const;

  protected readonly problem = linkedSignal<EditTarget | null, string>({
    source: this.target,
    computation: () => '',
  });
  private readonly id = computed(() => {
    const target = this.target();
    return target && 'id' in target ? target.id : null;
  });
  protected readonly exists = computed(() => !!this.id());
  protected readonly heading = computed(() => {
    const kind = this.target()?.kind;
    if (kind === 'habits') return this.exists() ? 'Edit habit' : 'Add a habit';
    if (kind === 'goals') return this.exists() ? 'Edit goal' : 'Add a goal';
    if (kind === 'pay') return 'Pay for this cycle';
    return {
      tasks: 'Edit task',
      events: 'Edit event',
      expenses: 'Edit expense',
      bills: 'Edit bill',
    }[kind ?? 'tasks'];
  });

  // Each form starts from what is saved when it opens, and is not disturbed while it is open.
  protected readonly habit = linkedSignal<EditTarget | null, Habit>({
    source: this.target,
    computation: () =>
      this.store.habits().find(({ id }) => id === this.id()) ?? {
        id: crypto.randomUUID(),
        name: '',
        restDays: [],
      },
  });
  protected readonly goal = linkedSignal<EditTarget | null, ReturnType<typeof goalForm>>({
    source: this.target,
    computation: () => goalForm(this.store.goals().find(({ id }) => id === this.id())),
  });
  protected readonly pay = linkedSignal<EditTarget | null, { takeHome: string; savings: string }>({
    source: this.target,
    computation: () => ({
      takeHome: text(this.store.pay()?.takeHome),
      savings: text(this.store.pay()?.plannedSavings),
    }),
  });
  protected readonly entry = linkedSignal<EditTarget | null, Entry | null>({
    source: this.target,
    computation: () => this.readEntry(),
  });

  private readEntry(): Entry | null {
    const target = this.target();
    const id = this.id();
    if (!target || !id) return null;
    const blank = newEntry('', this.store.today());
    const from = (change: Partial<Draft>): Entry => ({
      ...blank,
      draft: { ...blank.draft, alreadyLogged: 0, ...change },
    });
    switch (target.kind) {
      case 'tasks': {
        const task = this.store.tasks().find((item) => item.id === id);
        return task ? from({ kind: 'task', title: task.title, date: task.date }) : null;
      }
      case 'events': {
        const event = this.store.events().find((item) => item.id === id);
        return event ? from({ ...event, kind: 'event' }) : null;
      }
      case 'expenses': {
        const expense = this.store.expenses().find((item) => item.id === id);
        return expense ? from({ ...expense, kind: 'expense', title: expense.note }) : null;
      }
      case 'bills': {
        const bill = this.store.bills().find((item) => item.id === id);
        if (!bill) return null;
        const logged = this.store.billsThisCycle().find((due) => due.bill.id === id)?.alreadyLogged;
        return from({
          kind: 'bill',
          title: bill.name,
          amount: bill.amount,
          billKind: bill.kind,
          dueDay: bill.dueDay,
          alreadyLogged: logged ?? 0,
        });
      }
      default:
        return null;
    }
  }

  protected toggleRest(day: number): void {
    const { restDays } = this.habit();
    this.habit.set({
      ...this.habit(),
      restDays: restDays.includes(day) ? restDays.filter((d) => d !== day) : [...restDays, day],
    });
  }

  protected setTarget(value: string): void {
    this.habit.set({ ...this.habit(), target: value.trim() ? Number(value) : undefined });
  }

  protected set(change: Partial<ReturnType<typeof goalForm>>): void {
    this.goal.update((goal) => ({ ...goal, ...change }));
  }
  protected setMoney(key: 'target' | 'saved' | 'monthly', value: string): void {
    this.set({ [key]: value });
  }
  protected addStep(): void {
    this.set({
      steps: [...this.goal().steps, { id: crypto.randomUUID(), title: '', done: false }],
    });
  }
  protected renameStep(id: string, title: string): void {
    this.set({
      steps: this.goal().steps.map((step) => (step.id === id ? { ...step, title } : step)),
    });
  }
  protected dropStep(id: string): void {
    this.set({ steps: this.goal().steps.filter((step) => step.id !== id) });
  }

  protected saveHabit(event: Event): void {
    event.preventDefault();
    const { name, restDays, target, unit } = this.habit();
    if (!name.trim()) return this.problem.set('Give the habit a name.');
    if (restDays.length > 6)
      return this.problem.set('Leave at least one day that is not a rest day.');
    if (target !== undefined && !(Number.isInteger(target) && target > 0 && target <= 100_000))
      return this.problem.set('Write how many as a whole number, such as 8.');
    if (target && !unit?.trim()) return this.problem.set('Say what you count, such as glasses.');
    const { id } = this.habit();
    const count = target && { target, unit: unit!.trim() };
    this.finish(() => this.store.saveHabit({ id, name: name.trim(), restDays, ...count }));
  }

  protected saveGoal(event: Event): void {
    event.preventDefault();
    const form = this.goal();
    if (!form.name.trim()) return this.problem.set('Give the goal a name.');
    const [target, saved, monthly] = [form.target, form.saved, form.monthly].map(read);
    if (target === null || saved === null || monthly === null)
      return this.problem.set('Write amounts as numbers, such as 50,000.');
    if (!target && (saved || monthly))
      return this.problem.set('Enter the amount needed, so progress can be shown.');
    const habitTarget = Number(form.habitTarget);
    if (
      form.habitId &&
      !(Number.isInteger(habitTarget) && habitTarget > 0 && habitTarget < 100_000)
    )
      return this.problem.set('Enter how many times you want to do the habit, such as 150.');
    this.finish(() =>
      this.store.saveGoal({
        id: form.id,
        name: form.name.trim(),
        steps: form.steps
          .map((step) => ({ ...step, title: step.title.trim() }))
          .filter((step) => step.title),
        ...(target && { savings: { target, saved, monthly } }),
        ...(form.habitId && { habit: { habitId: form.habitId, target: habitTarget } }),
      }),
    );
  }

  protected savePay(event: Event): void {
    event.preventDefault();
    const takeHome = parseRupees(this.pay().takeHome);
    const savings = read(this.pay().savings);
    if (takeHome === null || savings === null)
      return this.problem.set('Write amounts as numbers, such as 80,000.');
    this.finish(() => this.store.saveCyclePay(takeHome, savings));
  }

  protected saveEntry(event: Event): void {
    event.preventDefault();
    const target = this.target();
    const { draft } = this.entry()!;
    const problem = draftProblem(draft, this.store.today());
    if (problem) return this.problem.set(problem);
    if (
      target?.kind === 'tasks' ||
      target?.kind === 'events' ||
      target?.kind === 'expenses' ||
      target?.kind === 'bills'
    )
      this.finish(() => this.store.change(target.kind, target.id, draft));
  }

  protected remove(name: string): void {
    const target = this.target();
    const id = this.id();
    if (!target || target.kind === 'pay' || !id) return;
    this.finish(() => this.store.remove(target.kind, id, name.trim() || 'this'));
  }

  private finish(save: () => void): void {
    if (this.store.offline())
      return this.problem.set('This cannot be saved right now. Try again when you are connected.');
    save();
    this.editor.close();
  }
}

function goalForm(goal: Goal | undefined) {
  return {
    id: goal?.id ?? crypto.randomUUID(),
    name: goal?.name ?? '',
    target: text(goal?.savings?.target),
    saved: text(goal?.savings?.saved),
    monthly: text(goal?.savings?.monthly),
    habitId: goal?.habit?.habitId ?? '',
    habitTarget: goal?.habit ? String(goal.habit.target) : '',
    steps: goal?.steps ?? ([] as GoalStep[]),
  };
}
