import { Component, inject, input } from '@angular/core';
import {
  LucideClock, LucideDynamicIcon, LucideMoon, LucideSun, LucideSunrise, LucideSunset,
} from '@lucide/angular'; // prettier-ignore
import { Appearance, SkyPhase } from '../state/appearance';
import { FestivalScene, SceneKite } from './festival-scene';

/** The sky with its hill town. Words go on top, on the calm side of the picture. */
@Component({
  selector: 'app-sky-hero',
  imports: [FestivalScene, LucideDynamicIcon],
  host: { class: 'block' },
  template: `
    <section
      class="sky relative isolate flex flex-col overflow-hidden rounded-[2rem]"
      [class]="tall() ? 'lg:min-h-[min(42rem,calc(100dvh-7rem))]' : 'lg:min-h-[22rem]'"
      [attr.aria-label]="label()"
      [attr.data-sky]="appearance.sky()"
    >
      <app-festival-scene
        class="absolute inset-x-0 bottom-0 -z-10"
        [class]="tall() ? 'h-72 sm:h-96 lg:h-[28rem]' : 'h-60 sm:h-72 lg:h-full'"
        [kites]="kites()"
      />
      <ng-content />
      @if (switcher()) {
        <div
          role="radiogroup"
          aria-label="Sky"
          class="absolute bottom-3 left-3 hidden rounded-full bg-sheet/85 p-0.5 text-syahi sm:left-5 sm:flex lg:bottom-3"
        >
          @for (option of options; track option.label) {
            <label
              class="grid h-11 w-11 place-items-center rounded-full text-soft hover:text-syahi has-checked:bg-firozi-wash has-checked:text-firozi has-focus-visible:outline-3 has-focus-visible:outline-firozi"
              [title]="option.label"
            >
              <input
                type="radio"
                name="hero-sky"
                class="sr-only"
                [attr.aria-label]="option.label"
                [checked]="appearance.fixedSky() === option.value"
                (change)="appearance.setSky(option.value)"
              />
              <svg [lucideIcon]="option.icon" size="18" aria-hidden="true"></svg>
            </label>
          }
        </div>
      }
    </section>
  `,
})
export class SkyHero {
  readonly kites = input.required<readonly SceneKite[]>();
  readonly label = input<string>();
  readonly tall = input(false);
  readonly switcher = input(false);
  protected readonly appearance = inject(Appearance);
  protected readonly options = [
    { value: null as SkyPhase | null, label: 'Follow the clock', icon: LucideClock.icon },
    { value: 'morning' as const, label: 'Morning sky', icon: LucideSunrise.icon },
    { value: 'day' as const, label: 'Day sky', icon: LucideSun.icon },
    { value: 'evening' as const, label: 'Evening sky', icon: LucideSunset.icon },
    { value: 'night' as const, label: 'Night sky', icon: LucideMoon.icon },
  ];
}
