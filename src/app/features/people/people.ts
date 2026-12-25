import { Component, computed, inject } from '@angular/core';
import { daysBetween, IsoDate } from '../../core/dates/dates';
import { agoText, dueText, everyText } from '../../core/life/dates';
import { LucidePencil } from '@lucide/angular';
import { Editor } from '../../state/editor';
import { LifeStore } from '../../state/life-store';
import { PlannerStore } from '../../state/planner-store';
import { Avatar } from '../../ui/avatar';
import { PageHead } from '../../ui/page-head';
import { DayPipe } from '../../ui/pipes';

@Component({
  selector: 'app-people',
  imports: [Avatar, DayPipe, LucidePencil, PageHead],
  template: `
    <app-page-head path="people" [memoryOnly]="true">
      <button type="button" class="btn" (click)="open(null)">Add a person</button>
    </app-page-head>
    @if (life.people().length) {
      @if (next(); as person) {
        <section
          class="hued relative isolate mb-6 flex flex-wrap items-center gap-x-6 gap-y-3 overflow-hidden rounded-3xl bg-tint p-6 text-deep lg:p-8"
          style="--hue: 8"
          aria-label="Next birthday"
        >
          <!-- Paper bunting -->
          <svg
            viewBox="0 0 400 60"
            class="absolute right-0 top-0 -z-10 w-[20rem] max-w-[60%]"
            aria-hidden="true"
          >
            <path
              d="M0 6Q100 44 200 16T400 20"
              fill="none"
              stroke="var(--paper)"
              stroke-width="1.500"
            />
            <g>
              <path d="M36 17l26 6l-17 24Z" fill="oklch(0.84 0.06 82)" />
              <path d="M92 27l27 -1l-14 26Z" fill="oklch(0.78 0.05 195)" />
              <path d="M150 24l26 -7l-7 28Z" fill="oklch(0.78 0.06 300)" />
              <path d="M210 15l27 -1l-13 26Z" fill="oklch(0.8 0.065 38)" />
              <path d="M268 13l27 2l-15 25Z" fill="oklch(0.8 0.055 158)" />
              <path d="M326 17l27 3l-16 24Z" fill="oklch(0.79 0.06 8)" />
            </g>
          </svg>
          <app-avatar class="!h-16 !w-16 [&_span]:!text-3xl" [name]="person.name" />
          <div class="min-w-0 pt-4 sm:pt-0">
            <h2 class="!text-[2rem]" style="overflow-wrap: anywhere">
              {{ person.name }}’s birthday is {{ soon(person.nextBirthday!) }}
            </h2>
            <p class="mt-1 text-lg">{{ person.nextBirthday! | day: 'long' }}</p>
          </div>
        </section>
      }
      <ul class="grid gap-5 sm:grid-cols-2 lg:gap-6 xl:grid-cols-3">
        @for (person of life.people(); track person.id) {
          <li class="card flex flex-col gap-4">
            <div class="flex items-center gap-3.5">
              <app-avatar class="!h-12 !w-12" [name]="person.name" />
              <div class="min-w-0 flex-1" style="overflow-wrap: anywhere">
                <h2>{{ person.name }}</h2>
                <p class="text-soft">{{ person.relation }}</p>
              </div>
              <button
                type="button"
                class="-mr-3 grid h-11 w-11 flex-none place-items-center self-start rounded-full text-soft hover:bg-well hover:text-syahi"
                title="Edit"
                [attr.aria-label]="'Edit ' + person.name"
                (click)="open(person.id)"
              >
                <svg lucidePencil size="16" aria-hidden="true"></svg>
              </button>
            </div>
            <dl class="grid grid-cols-2 gap-3 text-[0.9375rem]">
              <div>
                <dt class="text-soft">Birthday</dt>
                <dd class="font-medium">
                  {{ person.nextBirthday ? (person.nextBirthday | day) : 'Not added' }}
                </dd>
              </div>
              <div>
                <dt class="text-soft">Last spoke</dt>
                <dd class="font-medium">{{ person.last ? ago(person.last) : 'Not noted' }}</dd>
              </div>
            </dl>
            <div class="mt-auto flex items-center justify-between gap-3">
              <span
                class="text-[0.9375rem]"
                [class]="late(person.callBy) ? 'font-semibold text-rani' : 'text-soft'"
              >
                {{
                  late(person.callBy)
                    ? 'Time to talk'
                    : person.every
                      ? 'Talk ' + often(person.every)
                      : 'No reminder'
                }}
              </span>
              <button
                type="button"
                class="btn btn-quiet"
                [disabled]="person.last === store.today()"
                [class.!cursor-default]="person.last === store.today()"
                [attr.aria-label]="'I spoke to ' + person.name + ' today'"
                (click)="life.spokeTo(person.id)"
              >
                {{ person.last === store.today() ? 'Spoke today' : 'We spoke' }}
              </button>
            </div>
          </li>
        }
      </ul>
    } @else {
      <div class="card max-w-2xl">
        <p class="mb-5 text-lg">
          Add the few people you never want to lose touch with. You will see birthdays before they
          arrive, and who you have not called in a while.
        </p>
        <button type="button" class="btn" (click)="open(null)">Add the first person</button>
      </div>
    }
  `,
})
export class People {
  protected readonly life = inject(LifeStore);
  protected readonly store = inject(PlannerStore);
  private readonly editor = inject(Editor);
  protected readonly next = computed(() => this.life.birthdays()[0]);

  protected open(id: string | null): void {
    this.editor.open({ kind: 'life', list: 'people', id });
  }
  protected ago = (date: IsoDate): string => agoText(date, this.store.today());
  protected often = (days: number): string => everyText(days).toLowerCase();
  protected late = (date: IsoDate | null): boolean => !!date && date <= this.store.today();
  protected soon(date: IsoDate): string {
    const text = dueText(date, this.store.today()).toLowerCase();
    return daysBetween(this.store.today(), date) === 0 ? 'today' : text;
  }
}
