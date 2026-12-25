import { Component, computed, input } from '@angular/core';
import {
  LucideBookOpen, LucideDroplet, LucideDumbbell, LucideDynamicIcon, LucideFootprints,
  LucideGraduationCap, LucideGuitar, LucideHeart, LucideHouse, LucideIconInput, LucideLeaf,
  LucideMoon, LucidePenLine, LucidePhone, LucidePiggyBank, LucideSprout, LucideStar,
  LucideUtensils,
} from '@lucide/angular'; // prettier-ignore
import { HabitIcon } from '../core/life/habit-look';

const ICONS: Record<HabitIcon, LucideIconInput> = {
  water: LucideDroplet.icon,
  gym: LucideDumbbell.icon,
  book: LucideBookOpen.icon,
  walk: LucideFootprints.icon,
  sleep: LucideMoon.icon,
  calm: LucideLeaf.icon,
  call: LucidePhone.icon,
  music: LucideGuitar.icon,
  food: LucideUtensils.icon,
  write: LucidePenLine.icon,
  learn: LucideGraduationCap.icon,
  home: LucideHouse.icon,
  money: LucidePiggyBank.icon,
  care: LucideHeart.icon,
  plant: LucideSprout.icon,
  star: LucideStar.icon,
};

@Component({
  selector: 'app-habit-icon',
  imports: [LucideDynamicIcon],
  host: { class: 'inline-grid', 'aria-hidden': 'true' },
  template: `<svg [lucideIcon]="icon()" [size]="size()"></svg>`,
})
export class HabitIconView {
  readonly name = input.required<HabitIcon>();
  readonly size = input(20);
  protected readonly icon = computed(() => ICONS[this.name()]);
}
