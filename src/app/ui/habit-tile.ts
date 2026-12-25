import { Component, computed, inject, input } from '@angular/core';
import { LucideFlame, LucideMinus, LucidePencil, LucidePlus } from '@lucide/angular';
import { habitLook } from '../core/life/habit-look';
import { Editor } from '../state/editor';
import { LifeStore } from '../state/life-store';
import { HabitToday, PlannerStore } from '../state/planner-store';
import { HabitIconView } from './habit-icon';

const ROUND = 2 * Math.PI * 25;

/**
 * A habit for today, in its own quiet colour, filling up like a glass. A simple habit is ticked by
 * pressing anywhere on it. A counted one has plus and minus, and is done when it is full.
 */
@Component({
  selector: 'app-habit-tile',
  imports: [HabitIconView, LucideFlame, LucideMinus, LucidePencil, LucidePlus],
  host: { class: 'block' },
  template: `
    @let habit = item().habit;
    <div
      class="tile hued group relative isolate flex h-full min-h-38 flex-col overflow-hidden rounded-[1.25rem] bg-tint p-3 text-deep sm:p-3.5"
      [class.done]="item().done"
      [style.--hue]="look().hue"
    >
      <div
        class="fill absolute inset-x-0 bottom-0 -z-10"
        [class.invisible]="!share()"
        [style.height.%]="share() * 100"
      >
        <svg
          viewBox="0 0 200 12"
          preserveAspectRatio="none"
          class="wave absolute -top-2 left-0 h-2.5 w-[200%]"
          aria-hidden="true"
        >
          <path d="M0 6C12 0 38 0 50 6S88 12 100 6S138 0 150 6S188 12 200 6V12H0Z" />
        </svg>
      </div>

      <div class="flex items-center gap-2">
        <label
          class="dial relative grid h-11 w-11 flex-none place-items-center rounded-full"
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
          <app-habit-icon class="icon relative" [name]="look().icon" [size]="18" />
          <svg viewBox="0 0 24 24" class="badge absolute inset-1.5" aria-hidden="true">
            <circle cx="12" cy="12" r="12" />
            <path d="M7.500 12.300l3 3L16.500 9.200" />
          </svg>
        </label>
        @if (item().streak > 0) {
          <span
            class="flex items-center gap-1 text-[0.875rem] font-semibold leading-none"
            [class.max-sm:hidden]="counted()"
            [title]="item().streak + (item().streak === 1 ? ' day' : ' days') + ' in a row'"
          >
            <svg lucideFlame size="14" aria-hidden="true"></svg>
            {{ item().streak }}<span class="sr-only"> days in a row</span>
          </span>
        }
        @if (counted()) {
          <button
            type="button"
            class="step filled ml-auto"
            [attr.aria-label]="'Add ' + stepSize() + ' ' + habit.unit + ': ' + habit.name"
            (click)="add(1)"
          >
            <svg lucidePlus size="16" aria-hidden="true"></svg>
            @if (stepSize() > 1) {
              <span class="text-[0.9375rem] font-semibold" aria-hidden="true">{{
                stepSize()
              }}</span>
            }
          </button>
        } @else {
          <button
            type="button"
            class="step pencil ml-auto"
            title="Edit"
            [attr.aria-label]="'Edit ' + habit.name"
            (click)="editor.open({ kind: 'habits', id: habit.id })"
          >
            <svg lucidePencil size="15" aria-hidden="true"></svg>
          </button>
        }
      </div>

      <div class="mt-auto flex items-end justify-between gap-1 pt-4">
        <div class="min-w-0 flex-1 pb-1" style="overflow-wrap: anywhere">
          @if (counted()) {
            <button
              type="button"
              class="relative z-10 -mb-1 flex min-h-11 w-full items-end pb-1 text-left font-semibold leading-snug hover:underline"
              title="Edit"
              [attr.aria-label]="'Edit ' + habit.name"
              (click)="editor.open({ kind: 'habits', id: habit.id })"
            >
              {{ habit.name }}
            </button>
          } @else {
            <p class="font-semibold leading-snug">{{ habit.name }}</p>
          }
          <p class="text-[0.875rem] leading-snug">
            @if (counted()) {
              {{ value() }} of {{ habit.target }} {{ habit.unit }}
            } @else if (item().done) {
              Done
            } @else if (item().resting) {
              Rest day
            } @else {
              Not yet
            }
          </p>
        </div>
        @if (counted() && value()) {
          <button
            type="button"
            class="step"
            [attr.aria-label]="'Less: ' + habit.name"
            (click)="add(-1)"
          >
            <svg lucideMinus size="16" aria-hidden="true"></svg>
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    .tile {
      box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--tint-strong) 60%, transparent);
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
    .track,
    .bar {
      fill: none;
      stroke-width: 3.5;
      stroke-linecap: round;
    }
    .track {
      stroke: color-mix(in oklab, var(--paper) 35%, var(--tint));
    }
    .bar {
      stroke: var(--paper);
      transition: stroke-dashoffset 0.8s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    .badge {
      fill: var(--deep);
      transform: scale(0);
      transition: transform 0.3s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    .badge path {
      fill: none;
      stroke: var(--tint);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .done .badge {
      transform: none;
    }
    .step {
      position: relative;
      z-index: 10;
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      min-width: 2.75rem;
      min-height: 2.75rem;
      border-radius: 999px;
    }
    .step:hover {
      background: color-mix(in oklab, var(--sheet) 60%, transparent);
    }
    .filled {
      background: color-mix(in oklab, var(--sheet) 65%, transparent);
    }
    .filled:hover {
      background: var(--sheet);
    }
    .step:active {
      transform: scale(0.94);
    }
    /* With a mouse the pencil waits until the tile is pointed at. On touch it is always there. */
    @media (hover: hover) {
      .pencil {
        opacity: 0;
      }
      .tile:hover .pencil,
      .pencil:focus-visible {
        opacity: 1;
      }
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
