import { Component, inject } from '@angular/core';
import { Mood, MOODS } from '../data/models';
import { PlannerStore } from '../state/planner-store';
import { MoodFace } from './mood-face';

/** How today felt, as five faces with their words. */
@Component({
  selector: 'app-mood-picker',
  imports: [MoodFace],
  host: { class: 'block' },
  template: `
    <fieldset>
      <legend class="mb-2 font-semibold">How did the day feel?</legend>
      <div class="grid max-w-md grid-cols-5 gap-1.5">
        @for (mood of moods; track mood) {
          <label
            class="group grid justify-items-center gap-1 rounded-2xl py-2 text-[0.9375rem] transition-colors hover:bg-well has-checked:bg-firozi-wash has-checked:font-semibold has-focus-visible:outline-3 has-focus-visible:outline-firozi"
          >
            <input
              type="radio"
              class="peer sr-only"
              name="mood"
              [checked]="store.journalToday().mood === mood"
              (click)="choose($event, mood)"
            />
            <app-mood-face
              class="h-10 w-10 transition-transform duration-300 group-hover:scale-105 group-active:scale-90 peer-checked:scale-110"
              [mood]="mood"
            />
            {{ mood }}
          </label>
        }
      </div>
    </fieldset>
  `,
})
export class MoodPicker {
  protected readonly store = inject(PlannerStore);
  protected readonly moods = MOODS;

  protected choose(event: Event, mood: Mood): void {
    if (this.store.offline()) event.preventDefault();
    this.store.saveJournal({ mood });
  }
}
