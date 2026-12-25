import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { formatDate } from '../../core/dates/dates';
import { cycleFor, dueDatesIn } from '../../core/money/cycle';
import { habitLook } from '../../core/life/habit-look';
import { Paise, parseRupees } from '../../core/money/money';
import { safeToSpend } from '../../core/money/safe-to-spend';
import { Appearance } from '../../state/appearance';
import { PlannerStore } from '../../state/planner-store';
import { HabitIconView } from '../../ui/habit-icon';
import { MoneyPipe } from '../../ui/pipes';
import { SkyHero } from '../../ui/sky-hero';

const COMMON = ['Rent', 'Home loan EMI', 'Car EMI', 'Credit card', 'SIP', 'Electricity', 'Wifi'];
const QUESTIONS = 6;
const HABIT_IDEAS = [
  'Drink water',
  'Read',
  'Walk',
  'Exercise',
  'Meditate',
  'Sleep by 11',
  'Call family',
  'Write a line',
  'Skincare',
].map((name) => ({ name, ...habitLook(name) }));

interface Payment {
  key: number;
  name: string;
  amount: string;
  day: string;
}

/** Empty means zero. Null means it is not an amount. */
const read = (text: string): Paise | null => (/^\s*0*\s*$/.test(text) ? 0 : parseRupees(text));

/** Up to six questions, money last, each of which can be skipped. The amount builds up beside them. */
@Component({
  selector: 'app-setup',
  imports: [HabitIconView, MoneyPipe, RouterLink, SkyHero],
  templateUrl: './setup.html',
})
export class Setup {
  protected readonly store = inject(PlannerStore);
  protected readonly appearance = inject(Appearance);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly question = viewChild<ElementRef<HTMLElement>>('question');

  protected readonly common = COMMON;
  protected readonly questions = QUESTIONS;
  protected readonly step = signal(1);
  protected readonly problem = signal('');

  protected readonly name = signal(this.store.isSample() ? '' : this.store.name());
  protected readonly habitIdeas = HABIT_IDEAS;
  protected readonly habits = signal<string[]>([]);
  protected readonly kites = computed(() =>
    HABIT_IDEAS.filter(({ name }) => this.habits().includes(name)).map(({ name, hue }) => ({
      id: name,
      hue,
      up: true,
    })),
  );
  protected readonly salaryDay = signal('');
  protected readonly takeHome = signal('');
  protected readonly spent = signal('');
  protected readonly payments = signal<Payment[]>([]);
  protected readonly goalName = signal('');
  protected readonly goalTarget = signal('');
  protected readonly goalMonthly = signal('');
  private nextKey = 0;

  private readonly day = computed(() => {
    const day = Number(this.salaryDay());
    return this.salaryDay().trim() && Number.isInteger(day) && day >= 1 && day <= 31 ? day : null;
  });
  protected readonly cycle = computed(() => {
    const day = this.day();
    return day && cycleFor(this.store.today(), day);
  });
  protected readonly cycleText = computed(() => {
    const cycle = this.cycle();
    return cycle ? `${formatDate(cycle.start)} to ${formatDate(cycle.end)}` : '';
  });
  /** Only rows that are complete. */
  private readonly readyPayments = computed(() =>
    this.payments().flatMap(({ name, amount, day }) => {
      const paise = parseRupees(amount);
      const dueDay = Number(day);
      return name.trim() && paise && Number.isInteger(dueDay) && dueDay >= 1 && dueDay <= 31
        ? [{ name: name.trim(), amount: paise, dueDay }]
        : [];
    }),
  );
  protected readonly preview = computed(() => {
    const cycle = this.cycle();
    const takeHome = parseRupees(this.takeHome());
    if (!takeHome) return null;
    return safeToSpend({
      takeHome,
      fixedPayments: this.readyPayments().filter(
        ({ dueDay }) => !cycle || dueDatesIn(cycle, dueDay).length,
      ),
      plannedSavings: read(this.goalMonthly()) ?? 0,
      expenses: [read(this.spent()) ?? 0],
    });
  });

  protected toggleHabit(name: string): void {
    this.habits.update((list) =>
      list.includes(name) ? list.filter((item) => item !== name) : [...list, name],
    );
  }

  protected addPayment(name = ''): void {
    this.payments.update((list) => [...list, { key: this.nextKey++, name, amount: '', day: '' }]);
  }
  protected change(key: number, change: Partial<Payment>): void {
    this.payments.update((list) =>
      list.map((item) => (item.key === key ? { ...item, ...change } : item)),
    );
  }
  protected drop(key: number): void {
    this.payments.update((list) => list.filter((item) => item.key !== key));
  }
  protected has = (name: string): boolean => this.payments().some((item) => item.name === name);

  protected next(event: Event): void {
    event.preventDefault();
    this.problem.set(this.check());
    if (!this.problem()) this.go();
  }

  /** Leaves this question unanswered. */
  protected skip(): void {
    const clear = {
      1: () => this.name.set(''),
      2: () => this.habits.set([]),
      4: () => this.salaryDay.set(''),
      5: () => [this.takeHome, this.spent].forEach((box) => box.set('')),
      6: () => this.payments.set([]),
      3: () => [this.goalName, this.goalTarget, this.goalMonthly].forEach((box) => box.set('')),
    }[this.step()];
    clear?.();
    this.go();
  }

  protected back(): void {
    this.problem.set('');
    this.show(this.step() - 1);
  }

  private go(): void {
    this.problem.set('');
    if (this.step() < QUESTIONS) this.show(this.step() + 1);
    else this.finish();
  }

  private show(step: number): void {
    this.step.set(step);
    afterNextRender(() => this.question()?.nativeElement.focus(), { injector: this.injector });
  }

  private check(): string {
    switch (this.step()) {
      case 4:
        return this.day() || !this.salaryDay().trim() ? '' : 'Enter a day from 1 to 31.';
      case 5:
        if (this.takeHome().trim() && !parseRupees(this.takeHome()))
          return 'Write your pay as a number, such as 80,000.';
        return read(this.spent()) === null
          ? 'Write what you spent as a number, such as 6,500.'
          : '';
      case 6: {
        const started = this.payments().filter(({ amount, day }) => amount.trim() || day.trim());
        return started.length === this.readyPayments().length
          ? ''
          : 'Give each payment a name, an amount, and a day from 1 to 31.';
      }
      case 3: {
        const [target, monthly] = [read(this.goalTarget()), read(this.goalMonthly())];
        if (target === null || monthly === null)
          return 'Write amounts as numbers, such as 1,50,000.';
        if ((target || monthly) && !this.goalName().trim()) return 'Give the goal a name.';
        return monthly && !target ? 'Enter the amount needed as well.' : '';
      }
      default:
        return '';
    }
  }

  protected finish(): void {
    if (this.store.offline())
      return this.problem.set('This cannot be saved right now. Try again when you are connected.');
    this.store.finishSetup({
      name: this.name(),
      salaryDay: this.day(),
      takeHome: parseRupees(this.takeHome()),
      spentSoFar: read(this.spent()) ?? 0,
      payments: this.readyPayments(),
      goal: this.goalName().trim()
        ? {
            name: this.goalName().trim(),
            target: read(this.goalTarget()) || null,
            monthly: read(this.goalMonthly()) ?? 0,
          }
        : null,
      habits: this.habits(),
    });
    void this.router.navigateByUrl('/today');
  }
}
