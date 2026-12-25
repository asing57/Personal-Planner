import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideDynamicIcon } from '@lucide/angular';
import { todayInIndia } from '../../core/dates/dates';
import { habitLook } from '../../core/life/habit-look';
import { formatPaise, rupees } from '../../core/money/money';
import { safeToSpend } from '../../core/money/safe-to-spend';
import { describeDraft } from '../../core/quick-add/draft';
import { readLine } from '../../core/quick-add/read-line';
import { AccountStore } from '../../state/account-store';
import { PayStrip } from '../../ui/pay-strip';
import { SECTIONS } from '../../ui/sections';
import { SkyHero } from '../../ui/sky-hero';
import { AppearancePicker } from '../../ui/appearance-picker';
import { HabitIconView } from '../../ui/habit-icon';

const LINES = [
  'Dentist Tue 4pm',
  'Spent 450 lunch',
  'Rent 18000 on 5th every month',
  'Gym tomorrow 7am 45 min',
];

/** Things to tick on the front page. Each one flies its own kite. */
const SMALL_THINGS = [
  'Drink water',
  'Call home',
  'Walk after dinner',
  'Read ten pages',
  'Water the plants',
  'In bed by 11',
].map((name) => ({ name, ...habitLook(name) }));

@Component({
  selector: 'app-landing',
  imports: [AppearancePicker, HabitIconView, LucideDynamicIcon, PayStrip, RouterLink, SkyHero],
  templateUrl: './landing.html',
})
export class Landing {
  protected readonly account = inject(AccountStore);
  private readonly today = todayInIndia(new Date());

  protected readonly sections = SECTIONS;
  protected readonly things = SMALL_THINGS;
  protected readonly finished = signal<readonly string[]>(['Drink water', 'Call home']);
  protected readonly kites = computed(() =>
    SMALL_THINGS.map(({ name, hue }) => ({ id: name, hue, up: this.finished().includes(name) })),
  );
  protected toggle(name: string): void {
    this.finished.update((list) =>
      list.includes(name) ? list.filter((item) => item !== name) : [...list, name],
    );
  }

  // The real calculation, with sliders.
  protected readonly sliders = [
    { label: 'Take-home pay', value: signal(80_000), min: 20_000, max: 300_000, step: 1_000 },
    { label: 'Bills and EMIs', value: signal(40_000), min: 0, max: 200_000, step: 500 },
    { label: 'Savings', value: signal(10_000), min: 0, max: 100_000, step: 500 },
    { label: 'Spent so far', value: signal(6_500), min: 0, max: 100_000, step: 100 },
  ];
  protected readonly sum = computed(() => {
    const [pay, bills, savings, spent] = this.sliders.map(({ value }) => rupees(value()));
    return safeToSpend({
      takeHome: pay,
      fixedPayments: [{ amount: bills }],
      plannedSavings: savings,
      expenses: [spent],
    });
  });
  protected readonly amount = computed(() => formatPaise(Math.abs(this.sum().amount)));
  protected rupee = (value: number): string => formatPaise(rupees(value));

  // The real quick add, on whatever is typed.
  protected readonly lines = LINES;
  protected readonly line = signal(LINES[0]);
  protected readonly understood = computed(() => {
    const text = this.line().trim();
    return text ? describeDraft(readLine(text, this.today).draft, this.today) : '';
  });
}
