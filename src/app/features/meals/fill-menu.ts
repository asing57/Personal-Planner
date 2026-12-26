import { Component, computed, inject, input, model, signal } from '@angular/core';
import { IsoDate, minuteInIndia } from '../../core/dates/dates';
import { fillPlaces, pickIdea, Place, Proposal } from '../../core/food/food';
import { IDEAS } from '../../core/food/ideas';
import { isOver, newDay } from '../../core/life/day-plan';
import { MEAL_SLOTS } from '../../data/life';
import { LifeStore } from '../../state/life-store';
import { PlannerStore } from '../../state/planner-store';
import { DayPipe } from '../../ui/pipes';
import { Sheet } from '../../ui/sheet';

interface Row extends Proposal {
  on: boolean;
}

/** Ideas for the open places of a week. Nothing is on the menu until the person says so. */
@Component({
  selector: 'app-fill-menu',
  imports: [DayPipe, Sheet],
  template: `
    @if (places().length) {
      <button type="button" class="btn btn-quiet" (click)="start()">Fill my empty meals</button>
    }
    <app-sheet heading="Ideas for your empty meals" [(open)]="open">
      <p class="text-soft">
        Keep what you like. Nothing is on your menu until you add it.
        {{ chosenFood() }}
      </p>
      <form class="mt-3" (submit)="save($event)">
        @for (day of byDay(); track day.date) {
          <h3 class="mt-5 text-soft">{{ day.date | day: 'long' }}</h3>
          <ul class="rows">
            @for (row of day.rows; track row.slot) {
              <li class="flex items-center gap-3">
                <label class="check-row">
                  <input
                    type="checkbox"
                    class="check"
                    [checked]="row.on"
                    (change)="change(row, { on: !row.on })"
                  />
                  <span class="min-w-0">
                    <span class="block text-[0.9375rem] text-soft">{{ row.slot }}</span>
                    {{ row.idea.name }}
                  </span>
                </label>
                <button type="button" class="text-btn" (click)="another(row)">
                  Another<span class="sr-only"
                    >&nbsp;{{ row.slot }} for {{ row.date | day: 'dayName' }}</span
                  >
                </button>
              </li>
            }
          </ul>
        } @empty {
          <p class="py-4">No idea fits what you eat. Leave out fewer foods, then try again.</p>
        }
        <label class="check-row mt-4">
          <input
            type="checkbox"
            class="check"
            [checked]="buyToo()"
            (change)="buyToo.set(!buyToo())"
          />
          <span>Also put what they need on the shopping list</span>
        </label>
        <div class="sheet-actions">
          <button class="btn" [disabled]="!kept().length">
            Add {{ kept().length }} {{ kept().length === 1 ? 'meal' : 'meals' }}
          </button>
        </div>
      </form>
    </app-sheet>
  `,
})
export class FillMenu {
  private readonly life = inject(LifeStore);
  private readonly store = inject(PlannerStore);
  readonly days = input.required<IsoDate[]>();
  protected readonly open = model(false);
  protected readonly rows = signal<Row[]>([]);
  protected readonly buyToo = signal(false);
  protected readonly kept = computed(() => this.rows().filter(({ on }) => on));
  protected readonly byDay = computed(() =>
    [...new Set(this.rows().map(({ date }) => date))].map((date) => ({
      date,
      rows: this.rows().filter((row) => row.date === date),
    })),
  );
  protected readonly chosenFood = computed(() => {
    const { diet, avoid } = this.life.food();
    if (diet === 'Anything' && !avoid.length) return 'Choose what you eat in Food ideas.';
    return 'They follow what you chose in Food ideas.';
  });
  /** From today on. Meals of today that are over are left alone. */
  protected readonly places = computed<Place[]>(() => {
    const today = this.store.today();
    const plan = this.life.dayPlan() ?? newDay();
    const now = minuteInIndia(new Date());
    return this.days()
      .filter((date) => date >= today)
      .flatMap((date) => MEAL_SLOTS.map((slot) => ({ date, slot })))
      .filter(({ date, slot }) => !this.life.meal(date, slot))
      .filter(({ date, slot }) => date !== today || !isOver(plan, slot, now));
  });

  protected start(): void {
    if (!this.store.canChange()) return;
    this.buyToo.set(false);
    this.rows.set(
      fillPlaces(IDEAS, this.life.food(), this.places(), this.onMenu()).map((row) => ({
        ...row,
        on: true,
      })),
    );
    this.open.set(true);
  }

  protected change(row: Row, change: Partial<Row>): void {
    this.rows.update((rows) => rows.map((item) => (item === row ? { ...item, ...change } : item)));
  }

  protected another(row: Row): void {
    const used = [...this.onMenu(), ...this.rows().map(({ idea }) => idea.name)];
    const names = new Set(used.map((name) => name.toLowerCase()));
    const idea = pickIdea(IDEAS, this.life.food(), row.slot, names);
    if (idea) this.change(row, { idea, on: true });
  }

  protected save(event: Event): void {
    event.preventDefault();
    const kept = this.kept();
    if (!kept.length) return;
    const saved = this.life.addToMenu(
      kept.map(({ date, slot, idea }) => ({ date, slot, text: idea.name })),
      this.buyToo() ? kept.flatMap(({ idea }) => idea.buy) : [],
      `${kept.length} ${kept.length === 1 ? 'meal' : 'meals'} added to your menu`,
    );
    if (saved) this.open.set(false);
  }

  private onMenu(): string[] {
    return this.days().flatMap((date) => MEAL_SLOTS.map((slot) => this.life.meal(date, slot)));
  }
}
