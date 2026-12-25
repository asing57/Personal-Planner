import { Component, computed, inject, input } from '@angular/core';
import { LucideFlame, LucideMinus, LucidePencil, LucidePlus } from '@lucide/angular';
import { habitLook } from '../core/life/habit-look';
import { Editor } from '../state/editor';
import { LifeStore } from '../state/life-store';
import { HabitToday, PlannerStore } from '../state/planner-store';
import { HabitIconView } from './habit-icon';
import { DayPipe } from './pipes';

const ROUND = 2 * Math.PI * 25;

/**
 * A habit for today, in its own colour, filling up like a glass. A simple habit is ticked by
 * pressing anywhere on it. A counted one has minus and plus, and is done when it is full.
 */
@Component({
  selector: 'app-habit-tile',
  imports: [DayPipe, HabitIconView, LucideFlame, LucideMinus, LucidePencil, LucidePlus],
  host: { class: 'block' },
  template: `
    @let habit = item().habit;
    <div
      class="tile hued group relative isolate flex h-full min-h-48 flex-col overflow-hidden rounded-3xl bg-tint p-3.5 text-deep sm:p-4"
      [class.done]="item().done"
      [style.--hue]="look().hue"
    >
      <div class="fill absolute inset-x-0 bottom-0 -z-10" [style.height.%]="share() * 100">
        <svg
          viewBox="0 0 200 12"
          preserveAspectRatio="none"
          class="wave absolute -top-2.5 left-0 h-3 w-[200%]"
          aria-hidden="true"
        >
          <path d="M0 6C12 0 38 0 50 6S88 12 100 6S138 0 150 6S188 12 200 6V12H0Z" />
        </svg>
      </div>

      <div class="flex items-start justify-between gap-2">
        <label
          class="dial relative grid h-13 w-13 flex-none place-items-center rounded-full"
          [class]="counted() ? 'z-10' : 'whole'"
        >
          <input
            type="checkbox"
            class="sr-only"
            [attr.aria-label]="habit.name"
            [checked]="item().done"
            (click)="toggle($event)"
          />
          <svg viewBox="0 0 60 60" class="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle class="track" cx="30" cy="30" r="25" />
            <circle
              class="bar"
              cx="30"
              cy="30"
              r="25"
              [style.stroke-dasharray]="round"
              [style.stroke-dashoffset]="round * (1 - share())"
              [style.opacity]="share() ? 1 : 0"
            />
          </svg>
          <app-habit-icon class="icon relative" [name]="look().icon" [size]="23" />
          <svg
            viewBox="0 0 24 24"
            class="badge absolute -bottom-0.5 -right-0.5 h-6 w-6"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="11" />
            <path d="M7 12.500l3.500 3.500L17 9" />
          </svg>
        </label>
        <span class="-mr-1.5 -mt-2 flex flex-col-reverse items-end">
          @if (item().streak > 0) {
            <span
              class="flex items-center gap-1 rounded-full bg-sheet/70 py-1 pl-2 pr-2.5 text-[0.875rem] font-bold leading-none"
              [title]="item().streak + (item().streak === 1 ? ' day' : ' days') + ' in a row'"
            >
              <svg lucideFlame size="15" aria-hidden="true"></svg>
              {{ item().streak }}<span class="sr-only"> days in a row</span>
            </span>
          }
          <button
            type="button"
            class="relative z-10 grid h-11 w-11 place-items-center rounded-xl opacity-65 hover:opacity-100 focus-visible:opacity-100"
            [attr.aria-label]="'Edit ' + habit.name"
            (click)="editor.open({ kind: 'habits', id: habit.id })"
          >
            <svg lucidePencil size="16" aria-hidden="true"></svg>
          </button>
        </span>
      </div>

      <p class="mt-3 text-[1.0625rem] font-[650] leading-snug" style="overflow-wrap: anywhere">
        {{ habit.name }}
      </p>
      <p class="text-[0.9375rem] leading-snug">
        @if (counted()) {
          {{ value() }} of {{ habit.target }} {{ habit.unit }}
        } @else if (item().done) {
          Done for today
        } @else if (item().resting) {
          Rest day
        } @else {
          Not yet today
        }
      </p>

      <div class="mt-auto pt-2.5">
        @if (counted()) {
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="step"
              [attr.aria-label]="'Less: ' + habit.name"
              [disabled]="!value()"
              (click)="add(-1)"
            >
              <svg lucideMinus size="18" aria-hidden="true"></svg>
            </button>
            <button
              type="button"
              class="step step-more flex-1"
              [attr.aria-label]="'Add ' + stepSize() + ' ' + habit.unit + ': ' + habit.name"
              (click)="add(1)"
            >
              <svg lucidePlus size="18" aria-hidden="true"></svg>
              @if (stepSize() > 1) {
                <span class="font-bold" aria-hidden="true">{{ stepSize() }}</span>
              }
            </button>
          </div>
        } @else {
          <span class="flex max-w-44 justify-between pb-1" aria-hidden="true">
            @for (day of item().week; track day.date) {
              <span class="grid justify-items-center gap-1.5">
                <span class="day" [class]="day.state"></span>
                <span
                  class="text-[0.75rem] leading-none"
                  [class]="day.date === store.today() ? 'font-extrabold' : ''"
                  >{{ (day.date | day: 'dayName').charAt(0) }}</span
                >
              </span>
            }
          </span>
        }
      </div>
    </div>
  `,
  styles: `
    .tile {
      transition:
        transform 0.28s cubic-bezier(0.3, 1.5, 0.6, 1),
        box-shadow 0.28s;
    }
    .tile:hover {
      box-shadow: 0 16px 28px -18px var(--shadow);
      transform: translateY(-2px);
    }
    .tile:active {
      transform: scale(0.975);
    }
    .tile:has(input:focus-visible) {
      outline: 3px solid var(--firozi);
      outline-offset: 2px;
    }
    /* The tick box of a simple habit covers the whole tile. */
    .whole::after {
      content: '';
      position: absolute;
      inset: -1rem;
      width: 40rem;
      height: 40rem;
    }
    .fill {
      background: var(--tint-strong);
      transition: height 0.9s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    .wave path {
      fill: var(--tint-strong);
    }
    .tile:hover .wave {
      animation: roll 7s linear infinite;
    }
    @keyframes roll {
      to {
        transform: translateX(-50%);
      }
    }
    .track,
    .bar {
      fill: none;
      stroke-width: 5;
      stroke-linecap: round;
    }
    .track {
      stroke: color-mix(in oklab, var(--paper) 32%, var(--tint));
      fill: var(--sheet);
    }
    .bar {
      stroke: var(--paper);
      transition: stroke-dashoffset 0.8s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    .badge {
      fill: var(--deep);
      transform: scale(0);
      transition: transform 0.35s cubic-bezier(0.3, 1.8, 0.5, 1);
    }
    .badge path {
      fill: none;
      stroke: var(--tint);
      stroke-width: 2.6;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .done .badge {
      transform: none;
    }
    .step {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.15rem;
      min-width: 2.75rem;
      min-height: 2.75rem;
      border-radius: 0.95rem;
      background: color-mix(in oklab, var(--sheet) 72%, transparent);
      position: relative;
      z-index: 10;
      transition: transform 0.2s cubic-bezier(0.3, 1.6, 0.6, 1);
    }
    .step:hover {
      background: var(--sheet);
    }
    .step:active {
      transform: scale(0.92);
    }
    .step:disabled {
      opacity: 0.45;
      cursor: default;
    }
    .day {
      width: 0.625rem;
      height: 0.625rem;
      rotate: 45deg;
      border-radius: 2.5px;
      box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--deep) 55%, transparent);
    }
    .day.done {
      background: var(--deep);
    }
    .day.rest {
      scale: 0.45;
      background: var(--deep);
    }
  `,
})
export class HabitTile {
  readonly item = input.required<HabitToday>();
  readonly index = input(0);
  protected readonly store = inject(PlannerStore);
  protected readonly editor = inject(Editor);
  private readonly life = inject(LifeStore);
  protected readonly round = ROUND;

  protected readonly look = computed(() => habitLook(this.item().habit.name, this.index()));
  protected readonly counted = computed(() => !!this.item().habit.target);
  protected readonly value = computed(() => this.life.amount(this.item().habit.id));
  protected readonly share = computed(() => {
    const { habit, done } = this.item();
    if (done || !habit.target) return done ? 1 : 0;
    return Math.min(1, this.value() / habit.target);
  });
  protected readonly stepSize = computed(() => {
    const target = this.item().habit.target ?? 1;
    return target >= 1000 ? 1000 : target >= 10 ? 5 : 1;
  });

  protected toggle(event: Event): void {
    const { habit, done } = this.item();
    if (this.store.offline()) event.preventDefault();
    if (habit.target) this.life.setAmount(habit.id, done ? 0 : habit.target);
    else this.store.toggleHabit(habit.id);
  }

  protected add(steps: number): void {
    this.life.setAmount(this.item().habit.id, this.value() + steps * this.stepSize());
  }
}
