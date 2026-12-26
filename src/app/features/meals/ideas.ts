import { Component, computed, inject, signal } from '@angular/core';
import { addDays, IsoDate } from '../../core/dates/dates';
import {
  AVOID, Diet, DIETS, findIdeas, FoodIdea, Group, GROUPS, Inside, INSIDE_NAMES,
} from '../../core/food/food'; // prettier-ignore
import { IDEAS } from '../../core/food/ideas';
import { MEAL_SLOTS, MealSlot } from '../../data/life';
import { LifeStore } from '../../state/life-store';
import { PlannerStore } from '../../state/planner-store';
import { MealsHead } from '../../ui/meals-head';
import { DayPipe } from '../../ui/pipes';
import { Sheet } from '../../ui/sheet';

const PAGE = 12;
const SHORT: Partial<Record<Inside, string>> = {
  Nuts: 'tree nuts',
  Seeds: 'other seeds',
  Onion: 'onion or garlic',
};

@Component({
  selector: 'app-ideas',
  imports: [DayPipe, MealsHead, Sheet],
  template: `
    <app-meals-head line="Everyday ideas for your menu" />
    <div class="grid items-start gap-4 lg:grid-cols-12 lg:gap-6">
      <section class="card lg:sticky lg:top-6 lg:col-span-4" aria-labelledby="eat-title">
        <h2 id="eat-title">What I eat</h2>
        <label class="mt-3 grid gap-1.5 font-semibold">
          Diet
          <select
            class="field font-normal"
            [disabled]="store.offline()"
            (change)="setDiet($any($event.target).value)"
          >
            @for (diet of diets; track diet) {
              <option [value]="diet" [selected]="diet === life.food().diet">{{ diet }}</option>
            }
          </select>
        </label>
        <details class="mt-3">
          <summary class="min-h-11 content-center font-semibold">
            Leave out{{ leftOut() ? ': ' + leftOut() : '' }}
          </summary>
          <fieldset class="mt-1 grid grid-cols-2 gap-x-4" [disabled]="store.offline()">
            <legend class="sr-only">Foods to leave out</legend>
            @for (item of avoid; track item) {
              <label class="check-row">
                <input
                  type="checkbox"
                  class="check"
                  [checked]="life.food().avoid.includes(item)"
                  (change)="toggleAvoid(item)"
                />
                <span>{{ names[item] }}</span>
              </label>
            }
          </fieldset>
        </details>
        <p class="mt-3 text-[0.9375rem] text-soft">
          With an allergy, always read the label on the packet. Hing, spice mixes and sauces can
          contain wheat or nuts, and this list cannot know your brand.
        </p>
      </section>

      <section class="card min-w-0 lg:col-span-8" aria-labelledby="ideas-title">
        <h2 id="ideas-title">Find something to eat</h2>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <input
            type="search"
            class="field"
            aria-label="Search food ideas"
            placeholder="Paneer, rice, banana…"
            maxlength="60"
            [value]="words()"
            (input)="words.set($any($event.target).value); shown.set(page)"
          />
          <select
            class="field"
            aria-label="Kind of food"
            (change)="group.set($any($event.target).value || null); shown.set(page)"
          >
            <option value="">All kinds</option>
            @for (name of groups; track name) {
              <option [value]="name">{{ name }}</option>
            }
          </select>
        </div>
        <fieldset class="mt-3 flex flex-wrap gap-2">
          <legend class="sr-only">Meal</legend>
          @for (option of slotChoices; track option.name) {
            <label class="choice">
              <input
                type="radio"
                name="idea-slot"
                class="sr-only"
                [checked]="slot() === option.slot"
                (change)="slot.set(option.slot); shown.set(page)"
              />
              {{ option.name }}
            </label>
          }
        </fieldset>
        <p class="mt-4 text-soft" role="status">
          {{ found().length }} {{ found().length === 1 ? 'idea' : 'ideas' }}
        </p>
        <ul class="mt-1 grid gap-x-10 md:grid-cols-2" data-testid="ideas">
          @for (idea of found().slice(0, shown()); track idea.name) {
            <li class="border-t border-line py-4">
              <h3 class="font-display !text-[1.375rem] !font-[440] !leading-snug">
                {{ idea.name }}
              </h3>
              <p class="text-soft">
                {{ idea.slots.join(', ') }}{{ idea.side ? ', as a side' : '' }}
              </p>
              <p class="mt-1.5">{{ idea.buy.join(', ') }}</p>
              @if (idea.inside.length) {
                <p class="text-[0.9375rem] text-soft">Contains: {{ inside(idea) }}</p>
              }
              <details>
                <summary class="min-h-11 content-center text-firozi">
                  How to make it<span class="sr-only">: {{ idea.name }}</span>
                </summary>
                <p class="max-w-prose pb-2">{{ idea.how }}</p>
              </details>
              <div class="flex flex-wrap gap-x-6">
                <button type="button" class="text-btn" (click)="choose(idea)">
                  Add to my menu<span class="sr-only">: {{ idea.name }}</span>
                </button>
                <button type="button" class="text-btn" (click)="life.addToShopping(idea.buy)">
                  Add to shopping list<span class="sr-only">: {{ idea.name }}</span>
                </button>
              </div>
            </li>
          } @empty {
            <li class="py-4">
              Nothing fits all of that. Try another word or meal, or leave out fewer foods.
            </li>
          }
        </ul>
        @if (found().length > shown()) {
          <button type="button" class="btn btn-quiet mt-3" (click)="shown.set(shown() + page)">
            Show more
          </button>
        }
      </section>
    </div>

    <app-sheet
      [heading]="chosen()?.name ?? ''"
      [open]="!!chosen()"
      (openChange)="$event || chosen.set(null)"
    >
      <form class="grid gap-5" (submit)="put($event)">
        <label class="grid gap-1.5 font-semibold">
          Day
          <select
            class="field font-normal"
            autofocus
            (change)="date.set($any($event.target).value)"
          >
            @for (day of days(); track day) {
              <option [value]="day" [selected]="day === date()">
                {{ day | day: 'long' }}{{ day === store.today() ? ', today' : '' }}
              </option>
            }
          </select>
        </label>
        <fieldset>
          <legend class="mb-2 font-semibold">Meal</legend>
          <div class="flex flex-wrap gap-2">
            @for (option of slots; track option) {
              <label class="choice">
                <input
                  type="radio"
                  name="put-slot"
                  class="sr-only"
                  [checked]="place() === option"
                  (change)="place.set(option)"
                />
                {{ option }}
              </label>
            }
          </div>
        </fieldset>
        <label class="check-row">
          <input
            type="checkbox"
            class="check"
            [checked]="buyToo()"
            (change)="buyToo.set(!buyToo())"
          />
          <span>Also put what it needs on the shopping list</span>
        </label>
        <p role="status">
          @if (life.meal(date(), place()); as now) {
            This replaces “{{ now }}”.
          }
        </p>
        <div class="sheet-actions"><button class="btn">Add to my menu</button></div>
      </form>
    </app-sheet>
  `,
})
export class Ideas {
  protected readonly life = inject(LifeStore);
  protected readonly store = inject(PlannerStore);
  protected readonly diets = DIETS;
  protected readonly avoid = AVOID;
  protected readonly names = INSIDE_NAMES;
  protected readonly groups = GROUPS;
  protected readonly slots = MEAL_SLOTS;
  protected readonly page = PAGE;
  protected readonly slotChoices: { name: string; slot: MealSlot | null }[] = [
    { name: 'Any meal', slot: null },
    ...MEAL_SLOTS.map((slot) => ({ name: slot, slot })),
  ];

  protected readonly words = signal('');
  protected readonly slot = signal<MealSlot | null>(null);
  protected readonly group = signal<Group | null>(null);
  protected readonly shown = signal(PAGE);
  protected readonly found = computed(() =>
    findIdeas(IDEAS, this.life.food(), {
      slot: this.slot(),
      group: this.group(),
      words: this.words(),
    }),
  );
  protected readonly leftOut = computed(() =>
    this.life
      .food()
      .avoid.map((item) => INSIDE_NAMES[item])
      .join('; '),
  );

  // The dialog for one idea.
  protected readonly chosen = signal<FoodIdea | null>(null);
  protected readonly date = signal<IsoDate>('');
  protected readonly place = signal<MealSlot>('Breakfast');
  protected readonly buyToo = signal(false);
  protected readonly days = computed(() =>
    Array.from({ length: 7 }, (_, index) => addDays(this.store.today(), index)),
  );

  protected inside = (idea: FoodIdea): string =>
    idea.inside.map((item) => SHORT[item] ?? item.toLowerCase()).join(', ');

  protected setDiet(diet: Diet): void {
    this.life.saveFood({ ...this.life.food(), diet });
  }

  protected toggleAvoid(item: Inside): void {
    const { diet, avoid } = this.life.food();
    this.life.saveFood({
      diet,
      avoid: AVOID.filter((name) => (name === item) !== avoid.includes(name)),
    });
  }

  protected choose(idea: FoodIdea): void {
    this.date.set(this.store.today());
    const slot = this.slot();
    this.place.set(slot && idea.slots.includes(slot) ? slot : idea.slots[0]);
    this.buyToo.set(false);
    this.chosen.set(idea);
  }

  protected put(event: Event): void {
    event.preventDefault();
    const idea = this.chosen()!;
    const meal = { date: this.date(), slot: this.place(), text: idea.name };
    const done = this.life.addToMenu(
      [meal],
      this.buyToo() ? idea.buy : [],
      `${idea.name} is on your menu`,
    );
    if (done) this.chosen.set(null);
  }
}
