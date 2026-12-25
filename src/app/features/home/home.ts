import { Component, computed, inject } from '@angular/core';
import { daysBetween, IsoDate } from '../../core/dates/dates';
import { dueText } from '../../core/life/dates';
import { Editor } from '../../state/editor';
import { LifeStore } from '../../state/life-store';
import { PlannerStore } from '../../state/planner-store';
import { ChoreRow } from '../../ui/chore-row';
import { PageHead } from '../../ui/page-head';
import { DayPipe } from '../../ui/pipes';

@Component({
  selector: 'app-home',
  imports: [ChoreRow, DayPipe, PageHead],
  template: `
    <app-page-head path="home" [memoryOnly]="true">
      <button
        type="button"
        class="btn"
        (click)="editor.open({ kind: 'life', list: 'chores', id: null })"
      >
        Add a chore
      </button>
      <button
        type="button"
        class="btn btn-quiet"
        (click)="editor.open({ kind: 'life', list: 'renewals', id: null })"
      >
        Add a renewal
      </button>
    </app-page-head>
    <div class="grid items-start gap-4 lg:grid-cols-12 lg:gap-5">
      <div class="grid gap-4 lg:col-span-7 lg:gap-5">
        <section class="card" aria-labelledby="now-title">
          <div class="flex items-baseline justify-between gap-3">
            <h2 id="now-title">To do today</h2>
            <p class="text-soft">
              {{
                life.choresToday().length ? doneToday() + ' of ' + life.choresToday().length : ''
              }}
            </p>
          </div>
          <div class="rows mt-2">
            @for (chore of life.choresToday(); track chore.id) {
              <app-chore-row [chore]="chore" [editable]="true" />
            } @empty {
              <p class="py-3 text-soft">Nothing is due. Put your feet up.</p>
            }
          </div>
        </section>
        <section class="card" aria-labelledby="later-title">
          <h2 id="later-title">Coming up</h2>
          <div class="rows mt-2">
            @for (chore of later(); track chore.id) {
              <app-chore-row [chore]="chore" [editable]="true" />
            } @empty {
              <p class="py-3 text-soft">
                Chores come back by themselves: tick one, and it waits until its next day.
              </p>
            }
          </div>
        </section>
      </div>
      <section class="card lg:col-span-5" aria-labelledby="renewals-title">
        <h2 id="renewals-title">Do not let these run out</h2>
        <ul class="mt-4 grid gap-3">
          @for (item of life.renewals(); track item.id) {
            <li>
              <button
                type="button"
                class="hued flex w-full items-center gap-4 rounded-2xl bg-tint p-3.5 text-left text-deep transition-transform hover:-translate-y-0.5"
                [style.--hue]="hue(item.date)"
                [attr.aria-label]="'Edit ' + item.title"
                (click)="editor.open({ kind: 'life', list: 'renewals', id: item.id })"
              >
                <span
                  class="grid h-13 w-13 flex-none place-content-center rounded-xl bg-sheet text-center leading-none"
                >
                  <span class="font-display text-xl font-bold">{{ +item.date.slice(8) }}</span>
                  <span class="mt-0.5 text-xs">{{ (item.date | day).split(' ')[1] }}</span>
                </span>
                <span class="min-w-0" style="overflow-wrap: anywhere">
                  <span class="block font-[650]">{{ item.title }}</span>
                  <span class="text-[0.9375rem]">{{ when(item.date) }}</span>
                </span>
              </button>
            </li>
          } @empty {
            <li class="text-soft">
              Insurance, passport, rent agreement: add the date, and it stays in sight.
            </li>
          }
        </ul>
      </section>
    </div>
  `,
})
export class Home {
  protected readonly life = inject(LifeStore);
  protected readonly editor = inject(Editor);
  private readonly store = inject(PlannerStore);
  protected readonly later = computed(() => {
    const now = new Set(this.life.choresToday().map(({ id }) => id));
    return this.life.chores().filter(({ id }) => !now.has(id));
  });
  protected readonly doneToday = computed(
    () => this.life.choresToday().filter((chore) => chore.doneToday).length,
  );
  protected when = (date: IsoDate): string => dueText(date, this.store.today());
  /** Near dates are warm, far ones are cool. The words say the same. */
  protected hue(date: IsoDate): number {
    const days = daysBetween(this.store.today(), date);
    return days <= 7 ? 8 : days <= 45 ? 82 : 195;
  }
}
