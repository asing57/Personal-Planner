import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
} from '@angular/core';
import { addDays, IsoDate } from '../../core/dates/dates';
import { PlannerStore } from '../../state/planner-store';
import { DayPipe, MoneyPipe } from '../../ui/pipes';
import { Sheet } from '../../ui/sheet';

const HEADINGS = ['What got done', 'What was spent', 'What moves to next week'];

@Component({
  selector: 'app-sunday-review',
  imports: [DayPipe, MoneyPipe, Sheet],
  template: `
    <app-sheet [heading]="heading()" [(open)]="open">
      <div class="min-h-44">
        @switch (step()) {
          @case (0) {
            <ul class="rows">
              @for (task of done(); track task.id) {
                <li class="py-2.5">{{ task.title }}</li>
              } @empty {
                <li>
                  No tasks were ticked off this week. That is fine. Decide what still matters in the
                  last step.
                </li>
              }
            </ul>
          }
          @case (1) {
            <p class="text-4xl font-bold" style="font-stretch: 112%">{{ spent() | money }}</p>
            <p class="mt-1">
              logged between {{ monday() | day }} and {{ sunday() | day }}.
              @if (store.safe(); as safe) {
                @if (safe.amount < 0) {
                  You are {{ -safe.amount | money }} over for this salary cycle.
                } @else {
                  {{ safe.amount | money }} is still safe to spend this salary cycle.
                }
              }
            </p>
          }
          @case (2) {
            @if (unfinished().length) {
              <p class="mb-1">
                Ticked tasks move to {{ nextMonday() | day: 'weekday' }}. Untick any you want to
                leave.
              </p>
            }
            <div class="rows">
              @for (task of unfinished(); track task.id) {
                <label class="check-row">
                  <input
                    type="checkbox"
                    class="check"
                    [checked]="moving().has(task.id)"
                    (change)="toggle(task.id)"
                  />
                  {{ task.title }}
                </label>
              } @empty {
                <p>Everything is done. Next week starts clear.</p>
              }
            </div>
          }
        }
      </div>
      <div class="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
        <span class="text-soft">Step {{ step() + 1 }} of 3</span>
        <span class="flex gap-2">
          @if (step() > 0) {
            <button type="button" class="btn btn-quiet" (click)="step.set(step() - 1)">Back</button>
          }
          @if (step() < 2) {
            <button type="button" class="btn" (click)="step.set(step() + 1)">Next</button>
          } @else {
            <button type="button" class="btn" (click)="finish()">Finish review</button>
          }
        </span>
      </div>
    </app-sheet>
  `,
})
export class SundayReview {
  readonly monday = input.required<IsoDate>();
  readonly open = model(false);
  protected readonly store = inject(PlannerStore);

  protected readonly step = signal(0);
  protected readonly moving = signal<ReadonlySet<string>>(new Set());
  protected readonly heading = computed(() => HEADINGS[this.step()]);
  protected readonly sunday = computed(() => addDays(this.monday(), 6));
  protected readonly nextMonday = computed(() => addDays(this.monday(), 7));
  protected readonly spent = computed(() => this.store.spentBetween(this.monday(), this.sunday()));
  private readonly weekTasks = computed(() =>
    this.store.tasks().filter((task) => task.date >= this.monday() && task.date <= this.sunday()),
  );
  protected readonly done = computed(() => this.weekTasks().filter((task) => task.done));
  protected readonly unfinished = computed(() => this.weekTasks().filter((task) => !task.done));

  constructor() {
    effect(() => {
      if (!this.open()) return;
      this.step.set(0);
      this.moving.set(new Set(untracked(this.unfinished).map((task) => task.id)));
    });
  }

  protected toggle(id: string): void {
    const next = new Set(this.moving());
    if (!next.delete(id)) next.add(id);
    this.moving.set(next);
  }

  protected finish(): void {
    this.store.finishReview(this.monday(), [...this.moving()]);
    this.open.set(false);
  }
}
