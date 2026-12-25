import { Component, computed, input } from '@angular/core';

/** Progress as a kite moving along its string. The numbers beside it say the same in words. */
@Component({
  selector: 'app-string-meter',
  host: { class: 'relative mx-2 block h-7', 'aria-hidden': 'true' },
  template: `
    <svg
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      class="absolute inset-0 h-full w-full overflow-visible"
      fill="none"
      stroke-linecap="round"
    >
      <path
        d="M0 2Q50 14 100 2"
        stroke="var(--line)"
        stroke-width="4"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    <svg
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      class="absolute inset-0 h-full w-full overflow-visible"
      fill="none"
      stroke-linecap="round"
      [style.clip-path]="'inset(-12px ' + (100 - share()) + '% -12px -3px)'"
    >
      <path
        d="M0 2Q50 14 100 2"
        [style.stroke]="colour()"
        stroke-width="4"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    <span
      class="absolute -ml-2 -mt-2 h-4 w-4 rotate-45 rounded-[3px] ring-2 ring-sheet"
      [style.background]="colour()"
      [style.left.%]="share()"
      [style.top.%]="top()"
    ></span>
  `,
})
export class StringMeter {
  readonly value = input.required<number>();
  readonly target = input.required<number>();
  readonly colour = input('var(--firozi-paper)');
  protected readonly share = computed(() =>
    this.target() > 0 ? Math.min(100, Math.max(0, (this.value() / this.target()) * 100)) : 0,
  );
  protected readonly top = computed(() => {
    const t = this.share() / 100;
    return (2 + 24 * t * (1 - t)) * 10;
  });
}
