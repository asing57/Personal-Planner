import { Component, computed, input } from '@angular/core';
import { HUES } from '../core/life/habit-look';

/** A person's initial on a small kite, always in the same colour for the same name. */
@Component({
  selector: 'app-avatar',
  host: {
    class: 'hued relative inline-grid h-12 w-12 flex-none place-items-center',
    'aria-hidden': 'true',
    '[style.--hue]': 'hue()',
  },
  template: `
    <span class="absolute inset-1.5 rotate-45 rounded-[0.7rem] bg-tint-strong"></span>
    <span class="relative font-display text-lg font-bold text-deep">{{ name().charAt(0) }}</span>
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  protected readonly hue = computed(() => {
    const sum = [...this.name()].reduce((total, letter) => total + letter.codePointAt(0)!, 0);
    return HUES[sum % HUES.length];
  });
}
