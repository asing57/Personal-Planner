import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import {
  dayInOrder, DayPlan, dayProblem, isNextDay, newDay, readTime, SLOTS, Slot, suggestedMeals,
  writeTime,
} from '../../core/life/day-plan'; // prettier-ignore
import { LifeStore } from '../../state/life-store';
import { PlannerStore } from '../../state/planner-store';
import { MealsHead } from '../../ui/meals-head';
import { TimePipe } from '../../ui/pipes';

type TimeKey = 'wake' | 'sleep' | 'workStart' | 'workEnd' | 'workout';

@Component({
  selector: 'app-my-day',
  imports: [MealsHead, TimePipe],
  template: `
    <app-meals-head line="Meal times that fit your usual day" />
    <form
      class="grid items-start gap-4 lg:grid-cols-12 lg:gap-6"
      novalidate
      (submit)="save($event)"
    >
      <div class="card grid gap-8 lg:col-span-7">
        <section aria-labelledby="hours-title">
          <h2 id="hours-title">Your usual hours</h2>
          <p class="mt-1 text-soft">Night shifts work too. Leave empty what does not apply.</p>
          <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            @for (box of boxes; track box.key) {
              <label class="grid content-start gap-1.5 font-semibold">
                {{ box.label }}
                <input
                  type="time"
                  class="field font-normal"
                  [readOnly]="store.offline()"
                  [value]="write(plan()[box.key])"
                  (change)="setTime(box.key, $any($event.target))"
                />
              </label>
            }
          </div>
        </section>

        <section aria-labelledby="times-title">
          <h2 id="times-title">Meal times</h2>
          <p class="mt-1 text-soft">
            Worked out from your hours. Change any of them, and your time stays.
          </p>
          <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            @for (slot of slots; track slot) {
              <div>
                <label class="grid gap-1.5 font-semibold">
                  {{ slot }}
                  <input
                    type="time"
                    class="field font-normal"
                    [readOnly]="store.offline()"
                    [value]="write(plan().meals[slot] ?? suggested()[slot])"
                    (change)="setMeal(slot, $any($event.target))"
                  />
                </label>
                @if (plan().meals[slot] !== null) {
                  <button type="button" class="text-btn text-[0.9375rem]" (click)="follow(slot)">
                    Use {{ suggested()[slot] | time
                    }}<span class="sr-only">&nbsp;for {{ slot }}</span>
                  </button>
                }
              </div>
            }
          </div>
        </section>

        <section aria-labelledby="coffee-title">
          <h2 id="coffee-title">Last tea or coffee</h2>
          <label class="mt-3 grid max-w-xs gap-1.5 font-semibold">
            Stop before sleep
            <select
              class="field font-normal"
              [disabled]="store.offline()"
              (change)="setCutOff($any($event.target).value)"
            >
              <option value="" [selected]="plan().cutOff === null">No reminder</option>
              @for (hours of hourChoices; track hours) {
                <option [value]="hours" [selected]="hours === plan().cutOff">
                  {{ hours }} hours before
                </option>
              }
            </select>
          </label>
          <p class="mt-2 text-[0.9375rem] text-soft">
            This is your own rule, not medical advice. Today shows the time.
          </p>
        </section>

        <div>
          <p class="text-rani" role="alert">{{ tried() || touched() ? problem() : '' }}</p>
          <div class="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
            <button class="btn">Save my day</button>
            @if (life.dayPlan()) {
              <button type="button" class="text-btn !text-rani" (click)="life.clearDay()">
                Remove my day
              </button>
            }
          </div>
        </div>
      </div>

      <section class="card lg:sticky lg:top-6 lg:col-span-5" aria-labelledby="flow-title">
        <h2 id="flow-title">How the day goes</h2>
        <ol class="mt-4" data-testid="my-day">
          @for (moment of moments(); track moment.name; let last = $last) {
            <li class="grid grid-cols-[5.25rem_1rem_1fr] gap-3">
              <span class="pb-5 text-soft">{{ moment.time | time }}</span>
              <span class="relative" aria-hidden="true">
                @if (!last) {
                  <span class="absolute bottom-0 left-1/2 top-3 w-px bg-line"></span>
                }
                <span
                  class="absolute left-1/2 top-1.5 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-sheet"
                  [class]="moment.meal ? 'bg-firozi' : 'bg-control'"
                ></span>
              </span>
              <span class="pb-5" [class.font-semibold]="moment.meal"
                >{{ moment.name }}
                @if (nextDay(moment.time)) {
                  <span class="block text-[0.9375rem] font-normal text-soft">after midnight</span>
                }
              </span>
            </li>
          }
        </ol>
      </section>
    </form>
  `,
})
export class MyDay {
  protected readonly life = inject(LifeStore);
  protected readonly store = inject(PlannerStore);
  protected readonly slots = SLOTS;
  protected readonly write = writeTime;
  protected readonly hourChoices = [4, 5, 6, 7, 8, 9, 10, 12];
  protected readonly boxes: { key: TimeKey; label: string }[] = [
    { key: 'wake', label: 'I wake up' },
    { key: 'sleep', label: 'I go to sleep' },
    { key: 'workout', label: 'I exercise' },
    { key: 'workStart', label: 'Work starts' },
    { key: 'workEnd', label: 'Work ends' },
  ];

  protected readonly plan = linkedSignal<DayPlan>(() => this.life.dayPlan() ?? newDay());
  protected readonly problem = computed(() => dayProblem(this.plan()));
  protected readonly tried = signal(false);
  protected readonly touched = signal(false);
  protected readonly suggested = computed(() => suggestedMeals(this.plan()));
  /** The last day that makes sense stays on screen while something is being corrected. */
  private readonly sound = linkedSignal<DayPlan, DayPlan>({
    source: this.plan,
    computation: (plan, before) => (dayProblem(plan) ? (before?.value ?? newDay()) : plan),
  });
  protected readonly moments = computed(() => dayInOrder(this.sound()));

  protected nextDay = (time: number): boolean => isNextDay(this.sound(), time);

  protected setTime(key: TimeKey, box: HTMLInputElement): void {
    const time = readTime(box.value);
    this.touched.set(true);
    if (time === null && (key === 'wake' || key === 'sleep')) {
      // A day needs both, so the last time comes back.
      box.value = writeTime(this.plan()[key]);
      return;
    }
    this.plan.update((plan) => ({ ...plan, [key]: time }));
  }

  protected setMeal(slot: Slot, box: HTMLInputElement): void {
    const time = readTime(box.value);
    this.touched.set(true);
    this.plan.update((plan) => ({ ...plan, meals: { ...plan.meals, [slot]: time } }));
    // Emptied: back to the suggested time, also when that was already shown.
    if (time === null) box.value = writeTime(this.suggested()[slot]);
  }

  protected follow(slot: Slot): void {
    this.plan.update((plan) => ({ ...plan, meals: { ...plan.meals, [slot]: null } }));
  }

  protected setCutOff(hours: string): void {
    this.touched.set(true);
    this.plan.update((plan) => ({ ...plan, cutOff: hours ? Number(hours) : null }));
  }

  protected save(event: Event): void {
    event.preventDefault();
    this.tried.set(true);
    if (!this.problem()) this.life.saveDay(this.plan());
  }
}
