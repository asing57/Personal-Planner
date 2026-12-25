import { Component, computed, input } from '@angular/core';
import { Mood } from '../data/models';

const LOOK: Record<Mood, { hue: number; mouth: string; brow: string }> = {
  Rough: { hue: 262, mouth: 'M13 28Q20 21 27 28', brow: 'M11 15L16 12.5M29 15L24 12.5' },
  Low: { hue: 232, mouth: 'M14 27Q20 23 26 27', brow: '' },
  Okay: { hue: 95, mouth: 'M14 26H26', brow: '' },
  Good: { hue: 158, mouth: 'M13 24Q20 31 27 24', brow: '' },
  Great: { hue: 38, mouth: 'M12 23H28Q26 32 20 32T12 23Z', brow: '' },
};
export const moodHue = (mood: Mood): number => LOOK[mood].hue;

/** A drawn face for a mood. The word always stands beside it. */
@Component({
  selector: 'app-mood-face',
  host: { class: 'hued inline-block', '[style.--hue]': 'look().hue', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 40 40" class="block h-full w-full">
      <circle cx="20" cy="20" r="19" fill="var(--paper-light)" />
      <path d="M4 25a17 17 0 0 0 32 0a19 19 0 0 1-32 0Z" fill="var(--paper)" opacity="0.55" />
      <g fill="#2a2433">
        <circle cx="14" cy="18" r="2.100" />
        <circle cx="26" cy="18" r="2.100" />
      </g>
      <path
        [attr.d]="look().mouth"
        [attr.fill]="mood() === 'Great' ? '#2a2433' : 'none'"
        stroke="#2a2433"
        stroke-width="2.200"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path [attr.d]="look().brow" stroke="#2a2433" stroke-width="2" stroke-linecap="round" />
    </svg>
  `,
})
export class MoodFace {
  readonly mood = input.required<Mood>();
  protected readonly look = computed(() => LOOK[this.mood()]);
}
