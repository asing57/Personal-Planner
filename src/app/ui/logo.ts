import { Component } from '@angular/core';

@Component({
  selector: 'app-logo',
  host: { class: 'inline-flex items-center gap-2.5 text-[1.3125rem]' },
  template: `
    <svg viewBox="0 0 24 28" class="h-7 w-6 flex-none" aria-hidden="true">
      <path d="M12 1L23 12L12 23Z" fill="var(--haldi)" />
      <path d="M12 1L1 12L12 23Z" fill="var(--rani-paper)" />
      <path d="M12 20L16.500 27H7.500Z" fill="var(--firozi-paper)" />
    </svg>
    <span class="font-display tracking-tight"><ng-content>Personal Planner</ng-content></span>
  `,
})
export class Logo {}
