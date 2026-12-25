import { Component, inject } from '@angular/core';
import { LucideMinus, LucidePlus } from '@lucide/angular';
import { formatDate, IsoDate } from '../../core/dates/dates';
import { agoText, hoursText } from '../../core/life/dates';
import { Editor } from '../../state/editor';
import { LifeStore, TARGETS } from '../../state/life-store';
import { PlannerStore } from '../../state/planner-store';
import { EditButton } from '../../ui/edit-button';
import { PageHead } from '../../ui/page-head';
import { WeekBars } from '../../ui/week-bars';

interface DayValue {
  date: IsoDate;
  value: number;
}
const day = (date: IsoDate): string => formatDate(date, 'weekday');

@Component({
  selector: 'app-health',
  imports: [EditButton, LucideMinus, LucidePlus, PageHead, WeekBars],
  template: `
    <app-page-head path="health" [memoryOnly]="true">
      <button
        type="button"
        class="btn"
        (click)="editor.open({ kind: 'life', list: 'workouts', id: null })"
      >
        Add a workout
      </button>
    </app-page-head>

    @let water = life.amount('water');
    @let sleep = life.amount('sleep');
    @let steps = life.amount('steps');
    <div class="grid gap-4 lg:grid-cols-12 lg:gap-5">
      <section
        class="hued flex items-center gap-4 overflow-hidden rounded-3xl bg-tint p-5 text-deep sm:gap-7 sm:p-7 lg:col-span-5"
        style="--hue: 232"
        aria-labelledby="water-title"
      >
        <!-- A steel tumbler that fills as you drink -->
        <svg viewBox="0 0 140 190" class="h-44 flex-none sm:h-60" aria-hidden="true">
          <defs>
            <clipPath id="tumbler">
              <path d="M20 20H120L108 172Q107 180 98 180H42Q33 180 32 172Z" />
            </clipPath>
          </defs>
          <g clip-path="url(#tumbler)">
            <rect width="140" height="190" fill="var(--sheet)" opacity="0.75" />
            <g class="water" [style.transform]="'translateY(' + (180 - fill(water) * 146) + 'px)'">
              <path
                class="roll"
                d="M0 4C17 -3 53 -3 70 4S123 11 140 4S193 -3 210 4S263 11 280 4V200H0Z"
                fill="var(--paper-light)"
              />
              <path
                class="roll back"
                d="M0 10C17 17 53 17 70 10S123 3 140 10S193 17 210 10S263 3 280 10V200H0Z"
                fill="var(--paper)"
              />
            </g>
          </g>
          <path
            d="M20 20H120L108 172Q107 180 98 180H42Q33 180 32 172Z"
            fill="none"
            stroke="var(--deep)"
            stroke-width="4"
            stroke-linejoin="round"
          />
          <path d="M14 20H126" stroke="var(--deep)" stroke-width="6" stroke-linecap="round" />
          <path
            d="M38 40L46 150"
            stroke="#fff"
            stroke-width="6"
            stroke-linecap="round"
            opacity="0.55"
          />
        </svg>
        <div class="min-w-0 flex-1">
          <h2 id="water-title">Water</h2>
          <p class="mt-1 font-display text-5xl font-[660] leading-none tracking-tight">
            {{ water }}<span class="text-2xl"> of {{ targets.water }}</span>
          </p>
          <p class="mt-1.5">
            {{
              water >= targets.water
                ? 'glasses. That is today done.'
                : 'glasses, ' + (targets.water - water) + ' to go'
            }}
          </p>
          <div class="mt-5 flex gap-2">
            <button
              type="button"
              class="round"
              aria-label="One glass less"
              [disabled]="!water"
              (click)="life.setAmount('water', water - 1)"
            >
              <svg lucideMinus size="20" aria-hidden="true"></svg>
            </button>
            <button type="button" class="round more" (click)="life.setAmount('water', water + 1)">
              <svg lucidePlus size="20" aria-hidden="true"></svg>Drank one
            </button>
          </div>
        </div>
      </section>

      <section class="card hued lg:col-span-7" style="--hue: 262" aria-labelledby="sleep-title">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="sleep-title">Sleep</h2>
            <p class="figure mt-1">{{ sleep ? hours(sleep) : 'Not noted' }}</p>
          </div>
          <div class="flex gap-2">
            <button
              type="button"
              class="round soft"
              aria-label="15 minutes less sleep"
              [disabled]="!sleep"
              (click)="life.setAmount('sleep', sleep - 15)"
            >
              <svg lucideMinus size="20" aria-hidden="true"></svg>
            </button>
            <button
              type="button"
              class="round soft"
              aria-label="15 minutes more sleep"
              (click)="life.setAmount('sleep', sleep ? sleep + 15 : 420)"
            >
              <svg lucidePlus size="20" aria-hidden="true"></svg>
            </button>
          </div>
        </div>
        <app-week-bars
          class="mt-3"
          [days]="life.lastWeek('sleep')"
          [target]="targets.sleep"
          [say]="saySleep"
        />
      </section>

      <section class="card hued lg:col-span-7" style="--hue: 158" aria-labelledby="steps-title">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="steps-title">Steps</h2>
            <p class="figure mt-1">{{ steps.toLocaleString('en-IN') }}</p>
          </div>
          <label class="grid gap-1 text-[0.9375rem] text-soft">
            Steps today
            <input
              class="field !w-32"
              inputmode="numeric"
              maxlength="6"
              [readOnly]="store.offline()"
              [value]="steps || ''"
              (change)="setSteps($any($event.target))"
            />
          </label>
        </div>
        <app-week-bars
          class="mt-3"
          [days]="life.lastWeek('steps')"
          [target]="targets.steps"
          [say]="saySteps"
        />
      </section>

      <section class="card lg:col-span-5" aria-labelledby="workouts-title">
        <h2 id="workouts-title">Workouts</h2>
        <ul class="rows mt-2">
          @for (item of life.workouts(); track item.id) {
            <li class="flex min-h-16 items-center gap-4 py-1.5">
              <span
                class="hued grid h-12 w-12 flex-none place-content-center rounded-2xl bg-tint text-center text-deep"
                style="--hue: 38"
              >
                <span class="font-display text-lg font-bold leading-none">{{ item.minutes }}</span>
                <span class="text-xs leading-tight">min</span>
              </span>
              <span class="min-w-0 flex-1 leading-snug" style="overflow-wrap: anywhere">
                <span class="block font-[650]">{{ item.title }}</span>
                <span class="text-[0.9375rem] text-soft">{{ ago(item.date) }}</span>
              </span>
              <app-edit
                [target]="{ kind: 'life', list: 'workouts', id: item.id }"
                [name]="item.title"
              />
            </li>
          } @empty {
            <li class="py-3 text-soft">No workouts yet. A twenty-minute walk counts.</li>
          }
        </ul>
      </section>
    </div>
  `,
  styles: `
    .water {
      transition: transform 1.1s cubic-bezier(0.3, 1.2, 0.4, 1);
    }
    .roll {
      animation: roll 5s linear 3;
    }
    .back {
      animation-duration: 8s;
      animation-direction: reverse;
    }
    @keyframes roll {
      to {
        transform: translateX(-140px);
      }
    }
    .round {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.4rem;
      min-width: 3rem;
      min-height: 3rem;
      border-radius: 1rem;
      background: var(--sheet);
      color: var(--deep);
      font-weight: 650;
      transition: transform 0.2s cubic-bezier(0.3, 1.6, 0.6, 1);
    }
    .round:active {
      transform: scale(0.93);
    }
    .round:disabled {
      opacity: 0.5;
      cursor: default;
    }
    .more {
      padding-inline: 1rem;
      white-space: nowrap;
      background: var(--deep);
      color: var(--tint);
    }
    .soft {
      background: var(--tint);
    }
  `,
})
export class Health {
  protected readonly life = inject(LifeStore);
  protected readonly store = inject(PlannerStore);
  protected readonly editor = inject(Editor);
  protected readonly targets = TARGETS;
  protected readonly hours = hoursText;
  protected readonly ago = (date: IsoDate): string => agoText(date, this.store.today());
  protected readonly fill = (glasses: number): number => Math.min(1, glasses / TARGETS.water);
  protected readonly saySleep = ({ date, value }: DayValue): string =>
    `${day(date)}: ${value ? hoursText(value) : 'not noted'}, goal ${hoursText(TARGETS.sleep)}`;
  protected readonly saySteps = ({ date, value }: DayValue): string =>
    `${day(date)}: ${value.toLocaleString('en-IN')} steps, goal ${TARGETS.steps.toLocaleString('en-IN')}`;

  protected setSteps(box: HTMLInputElement): void {
    const value = Number(box.value.replace(/[,\s]/g, ''));
    if (Number.isInteger(value) && value >= 0 && value <= 200_000)
      this.life.setAmount('steps', value);
    else this.store.notice.set({ text: 'Write your steps as a number, such as 6,500.' });
    box.value = String(this.life.amount('steps') || '');
  }
}
