import { Component, computed, inject, signal } from '@angular/core';
import { addDays, dateInMonth, IsoDate, weekday } from '../../core/dates/dates';
import { JournalEntry } from '../../data/models';
import { PlannerStore } from '../../state/planner-store';
import { MoodFace } from '../../ui/mood-face';
import { MoodPicker } from '../../ui/mood-picker';
import { PageHead } from '../../ui/page-head';
import { DayPipe } from '../../ui/pipes';

@Component({
  selector: 'app-journal',
  imports: [DayPipe, MoodFace, MoodPicker, PageHead],
  template: `
    <app-page-head path="journal" />
    <div class="grid items-start gap-4 lg:grid-cols-12 lg:gap-6">
      <section class="card lg:col-span-7" aria-labelledby="write-title">
        <h2 id="write-title">{{ store.today() | day: 'long' }}</h2>
        <textarea
          class="field mb-5 mt-3 font-display !text-[1.375rem] !leading-snug"
          rows="4"
          maxlength="500"
          aria-label="About today"
          placeholder="One line is enough. What would you like to remember?"
          [readOnly]="store.offline()"
          [value]="store.journalToday().text"
          (change)="store.saveJournal({ text: $any($event.target).value })"
        ></textarea>
        <app-mood-picker />
      </section>

      <section class="card lg:col-span-5 lg:row-span-2" aria-labelledby="month-title">
        <div class="flex items-center justify-between gap-2">
          <h2 id="month-title">{{ title() }}</h2>
          <div class="flex">
            <button type="button" class="text-btn px-2" (click)="back.set(back() + 1)">
              Earlier
            </button>
            @if (back()) {
              <button type="button" class="text-btn px-2" (click)="back.set(back() - 1)">
                Later
              </button>
            }
          </div>
        </div>
        <div class="mt-2 grid grid-cols-7 text-center text-[0.875rem] text-soft" aria-hidden="true">
          @for (name of ['M', 'T', 'W', 'T', 'F', 'S', 'S']; track $index) {
            <span>{{ name }}</span>
          }
        </div>
        <ol class="mt-1 grid grid-cols-7 gap-1">
          @for (day of month(); track day.date; let first = $first) {
            <li
              class="grid aspect-square place-items-center rounded-xl text-[0.9375rem]"
              [style.grid-column-start]="first ? offset() : null"
              [class]="day.date === store.today() ? 'ring-1 ring-firozi' : ''"
            >
              @if (day.entry?.mood; as mood) {
                <app-mood-face
                  class="h-[68%] w-[68%]"
                  [mood]="mood"
                  [title]="(day.date | day) + ': ' + mood"
                />
                <span class="sr-only">{{ day.date | day }}, {{ mood }}</span>
              } @else {
                <span class="text-soft">{{ +day.date.slice(8) }}</span>
              }
            </li>
          }
        </ol>
        <p class="mt-4 text-soft">{{ summary() }}</p>
      </section>

      <section class="card lg:col-span-7" aria-labelledby="earlier-title">
        <h2 id="earlier-title">Earlier</h2>
        <ul class="rows mt-2">
          @for (entry of written(); track entry.date) {
            <li class="flex gap-4 py-3.5">
              @if (entry.mood) {
                <app-mood-face class="mt-0.5 h-8 w-8 flex-none" [mood]="entry.mood" />
              }
              <div class="min-w-0">
                <p class="text-[0.9375rem] text-soft">
                  {{ entry.date | day: 'weekday' }}{{ entry.mood ? ', ' + entry.mood : '' }}
                </p>
                <p
                  class="font-display text-[1.3125rem] leading-snug"
                  style="overflow-wrap: anywhere"
                >
                  {{ entry.text }}
                </p>
              </div>
            </li>
          } @empty {
            <li class="py-3 text-soft">Your lines gather here, newest first.</li>
          }
        </ul>
        @if (more()) {
          <button type="button" class="text-btn" (click)="shown.set(shown() + 20)">
            Show older lines
          </button>
        }
      </section>
    </div>
  `,
})
export class Journal {
  protected readonly store = inject(PlannerStore);
  /** Months before this one. */
  protected readonly back = signal(0);
  protected readonly shown = signal(10);

  private readonly first = computed<IsoDate>(() => {
    const [year, month] = this.store.today().split('-').map(Number);
    return dateInMonth(year, month - this.back(), 1);
  });
  protected readonly offset = computed(() => ((weekday(this.first()) + 6) % 7) + 1);
  protected readonly month = computed(() => {
    const entries = new Map(this.store.journal().map((entry) => [entry.date, entry]));
    const days: { date: IsoDate; entry?: JournalEntry }[] = [];
    const month = this.first().slice(0, 7);
    for (let date = this.first(); date.startsWith(month); date = addDays(date, 1))
      days.push({ date, entry: entries.get(date) });
    return days;
  });
  protected readonly title = computed(() =>
    new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(`${this.first()}T00:00:00Z`),
    ),
  );
  protected readonly summary = computed(() => {
    const moods = this.month().filter(({ entry }) => entry?.mood);
    const good = moods.filter(({ entry }) => entry!.mood === 'Good' || entry!.mood === 'Great');
    if (!moods.length) return 'No moods noted in this month.';
    return `${good.length} of ${moods.length} noted days felt good or great.`;
  });

  private readonly earlier = computed(() =>
    this.store
      .journal()
      .filter((entry) => entry.text && entry.date < this.store.today())
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  protected readonly written = computed(() => this.earlier().slice(0, this.shown()));
  protected readonly more = computed(() => this.earlier().length > this.shown());
}
