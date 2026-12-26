import { Component, computed, input } from '@angular/core';

/** A steel bucket, filled as far as it is funded. The numbers beside it say the same. */
@Component({
  selector: 'app-bucket',
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 120 128" class="h-full w-full">
      <defs>
        <clipPath [attr.id]="id()">
          <path d="M14 38H106L95 114Q94 121 87 121H33Q26 121 25 114Z" />
        </clipPath>
      </defs>
      <path
        d="M18 38C20 -4 100 -4 102 38"
        fill="none"
        stroke="var(--control)"
        stroke-width="2.5"
        stroke-linecap="round"
      />
      <g [attr.clip-path]="'url(#' + id() + ')'">
        <rect width="120" height="128" fill="var(--well)" />
        <g class="water" [style.transform]="'translateY(' + level() + 'px)'">
          <path
            d="M0 3C20 -2 40 -2 60 3S100 8 120 3V128H0Z"
            fill="var(--firozi-paper)"
            opacity="0.45"
          />
          <path d="M0 7C20 12 40 12 60 7S100 2 120 7V128H0Z" fill="var(--firozi-paper)" />
        </g>
      </g>
      <path
        d="M14 38H106L95 114Q94 121 87 121H33Q26 121 25 114Z"
        fill="none"
        stroke="var(--syahi-soft)"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <path d="M10 38H110" stroke="var(--syahi-soft)" stroke-width="4" stroke-linecap="round" />
    </svg>
  `,
  styles: `
    .water {
      transition: transform 0.9s cubic-bezier(0.3, 1.2, 0.4, 1);
    }
  `,
})
export class Bucket {
  readonly number = input.required<number>();
  /** 0 to 1. */
  readonly full = input.required<number>();
  protected readonly id = computed(() => `bucket-${this.number()}`);
  /** Empty sits below the rim of the clip; anything at all shows a little. */
  protected readonly level = computed(() => {
    const full = Math.min(1, this.full());
    return full > 0 ? 114 - full * 72 : 130;
  });
}
