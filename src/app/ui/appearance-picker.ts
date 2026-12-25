import { Component, inject } from '@angular/core';
import { Appearance, PALETTES, SkyPhase, Theme } from '../state/appearance';

/** Colours, light or dark, and the sky. Used in Settings and in the Colours dialog. */
@Component({
  selector: 'app-appearance-picker',
  host: { class: 'grid gap-6' },
  template: `
    <fieldset>
      <legend class="mb-2.5 font-semibold">Colours</legend>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        @for (palette of palettes; track palette.id) {
          <label
            class="group relative block overflow-hidden rounded-2xl bg-page ring-1 ring-line transition-transform duration-200 hover:-translate-y-0.5 has-checked:ring-3 has-checked:ring-firozi has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-firozi"
            [attr.data-palette]="palette.id"
          >
            <input
              type="radio"
              name="palette"
              class="sr-only"
              [checked]="appearance.palette() === palette.id"
              (change)="appearance.setPalette(palette.id)"
            />
            <svg viewBox="0 0 160 76" class="block w-full" aria-hidden="true">
              <rect width="160" height="76" fill="var(--firozi-wash)" />
              <circle cx="122" cy="22" r="8" fill="var(--haldi)" />
              <path
                d="M0 48C34 28 62 42 92 40S140 28 160 36V76H0Z"
                style="fill: oklch(0.8 var(--land-c) var(--land-h))"
              />
              <path
                d="M0 60C40 46 74 58 108 54S146 50 160 54V76H0Z"
                style="fill: oklch(0.64 calc(var(--land-c) * 1.2) var(--land-h))"
              />
              <g style="fill: oklch(0.72 var(--bloom-c) var(--bloom-h))">
                <circle cx="24" cy="46" r="8" />
                <circle cx="33" cy="49" r="6" />
                <circle cx="136" cy="45" r="6" />
              </g>
              <path d="M70 8L82 22L70 38L58 22Z" fill="var(--button)" />
              <path d="M70 38L58 62" stroke="var(--button)" stroke-width="1" />
            </svg>
            <span class="block bg-sheet px-3 py-2 text-syahi">
              <span class="block font-semibold">{{ palette.name }}</span>
              <span class="block text-[0.8125rem] leading-snug text-soft">{{ palette.about }}</span>
            </span>
          </label>
        }
      </div>
    </fieldset>
    <fieldset>
      <legend class="mb-2.5 font-semibold">Light or dark</legend>
      <div class="flex flex-wrap gap-2">
        @for (option of themes; track option.value) {
          <label class="choice">
            <input
              type="radio"
              name="theme"
              class="sr-only"
              [checked]="appearance.theme() === option.value"
              (change)="appearance.setTheme(option.value)"
            />
            {{ option.label }}
          </label>
        }
      </div>
    </fieldset>
    <fieldset>
      <legend class="mb-2.5 font-semibold">Sky on the Today screen</legend>
      <div class="flex flex-wrap gap-2">
        @for (option of skies; track option.label) {
          <label class="choice">
            <input
              type="radio"
              name="sky"
              class="sr-only"
              [checked]="appearance.fixedSky() === option.value"
              (change)="appearance.setSky(option.value)"
            />
            {{ option.label }}
          </label>
        }
      </div>
    </fieldset>
  `,
})
export class AppearancePicker {
  protected readonly appearance = inject(Appearance);
  protected readonly palettes = PALETTES;
  protected readonly themes: { value: Theme; label: string }[] = [
    { value: 'device', label: 'Match device' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
  protected readonly skies: { value: SkyPhase | null; label: string }[] = [
    { value: null, label: 'Follow the clock' },
    { value: 'morning', label: 'Morning' },
    { value: 'day', label: 'Day' },
    { value: 'evening', label: 'Evening' },
    { value: 'night', label: 'Night' },
  ];
}
