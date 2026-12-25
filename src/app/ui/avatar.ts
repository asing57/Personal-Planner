import { Component, computed, input } from '@angular/core';
import { HUES } from '../core/life/habit-look';

/** A person's initial, always in the same colour for the same name. */
@Component({
  selector: 'app-avatar',
  host: {
    class: 'hued relative inline-grid h-11 w-11 flex-none place-items-center',
    'aria-hidden': 'true',
    '[style.--hue]': 'hue()',
  },
  template: `
    <span class="absolute inset-0 rounded-full bg-tint-strong"></span>
    <span class="relative font-display text-xl text-deep">{{ name().charAt(0) }}</span>
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  protected readonly hue = computed(() => {
    const sum = [...this.name()].reduce((total, letter) => total + letter.codePointAt(0)!, 0);
    return HUES[sum % HUES.length];
  });
}
