import { Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { formatDate } from '../../core/dates/dates';
import { toCsv } from '../../core/export/csv';
import { formatPaise, parseRupees } from '../../core/money/money';
import { activePurchase, OFFERS, Purchase } from '../../core/plan/plan';
import { Payments } from '../../data/payments';
import { AccountStore } from '../../state/account-store';
import { Appearance, Theme } from '../../state/appearance';
import { PlannerStore } from '../../state/planner-store';
import { Sheet } from '../../ui/sheet';

const plain = (amount: number | undefined): string => (amount ? formatPaise(amount).slice(1) : '');

@Component({
  selector: 'app-settings',
  imports: [RouterLink, Sheet],
  template: `
    <h1 class="pb-5 pt-2">Settings</h1>
    <div class="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
      <form class="card grid gap-5" novalidate (submit)="save($event)">
        <h2>You and your pay</h2>
        <label class="grid gap-1.5 font-semibold">
          Name
          <input
            class="field font-normal"
            maxlength="80"
            autocomplete="given-name"
            [value]="form().name"
            (input)="set({ name: $any($event.target).value })"
          />
        </label>
        <div class="grid gap-4 sm:grid-cols-3">
          <label class="grid content-start gap-1.5 font-semibold">
            Salary day
            <input
              class="field font-normal"
              inputmode="numeric"
              maxlength="2"
              [value]="form().day"
              (input)="set({ day: $any($event.target).value })"
            />
          </label>
          <label class="grid content-start gap-1.5 font-semibold">
            Take-home pay in ₹
            <input
              class="field font-normal"
              inputmode="decimal"
              [value]="form().pay"
              (input)="set({ pay: $any($event.target).value })"
            />
          </label>
          <label class="grid content-start gap-1.5 font-semibold">
            Planned savings in ₹
            <input
              class="field font-normal"
              inputmode="decimal"
              [value]="form().savings"
              (input)="set({ savings: $any($event.target).value })"
            />
          </label>
        </div>
        <p class="text-soft">
          A salary day of 31 uses the last day of shorter months. Changes count from this cycle on.
        </p>
        <p class="text-rani" role="alert">{{ problem() }}</p>
        <button class="btn justify-self-start">Save changes</button>
      </form>

      <div class="grid gap-5">
        <section class="card" aria-labelledby="look-title">
          <h2 id="look-title">Appearance</h2>
          <div class="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="look-title">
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
        </section>

        <section class="card" aria-labelledby="plan-title">
          <h2 id="plan-title">Your plan</h2>
          <p class="mt-2">{{ planText() }}</p>
          <a routerLink="/pricing" class="text-btn">See pricing</a>
        </section>

        <section class="card" aria-labelledby="data-title">
          <h2 id="data-title">Your data</h2>
          <p class="mt-2 text-soft">
            Everything in your plan as one file, or your expenses as a table for Excel or Google
            Sheets.
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" class="btn btn-quiet" (click)="downloadAll()">
              Download everything
            </button>
            <button type="button" class="btn btn-quiet" (click)="downloadExpenses()">
              Download expenses
            </button>
          </div>
        </section>

        <section class="card" aria-labelledby="install-title">
          <h2 id="install-title">Keep it on your phone</h2>
          <p class="mt-2 text-soft">
            Open this page on your phone. In Chrome, open the menu and choose Add to Home screen. In
            Safari, tap Share, then Add to Home Screen.
          </p>
        </section>

        @if (account.available) {
          <section class="card" aria-labelledby="account-title">
            <h2 id="account-title">Account</h2>
            @if (account.account(); as person) {
              <p class="mt-2" style="overflow-wrap: anywhere">{{ person.email }}</p>
              <p class="text-rani" role="alert">{{ account.problem() }}</p>
              <div class="flex flex-wrap items-center gap-x-6">
                <button
                  type="button"
                  class="text-btn"
                  [disabled]="account.busy()"
                  (click)="signOut()"
                >
                  Sign out
                </button>
                <button type="button" class="text-btn !text-rani" (click)="askDelete()">
                  Delete my account
                </button>
              </div>
            } @else {
              <p class="my-2">You are not signed in.</p>
              <a routerLink="/sign-in" class="btn">Sign in</a>
            }
          </section>
        }
      </div>
    </div>

    <app-sheet heading="Delete your account" [(open)]="deleting">
      <form class="grid gap-4" novalidate (submit)="deleteAccount($event)">
        <p>
          This deletes your account and everything in it: pay, bills, expenses, tasks, habits, goals
          and journal. It cannot be undone, and we cannot bring it back.
        </p>
        <p>
          <button type="button" class="text-btn" (click)="downloadAll()">
            Download everything first
          </button>
        </p>
        <label class="grid gap-1.5 font-semibold">
          Type delete to confirm
          <input
            class="field font-normal"
            autocomplete="off"
            autocapitalize="off"
            [value]="confirm()"
            (input)="confirm.set($any($event.target).value)"
          />
        </label>
        <p class="text-rani" role="alert">{{ deleteProblem() }}</p>
        <div class="sheet-actions">
          <button class="btn btn-danger" [disabled]="busy()">Delete my account</button>
          <button type="button" class="text-btn" (click)="deleting.set(false)">Keep it</button>
        </div>
      </form>
    </app-sheet>
  `,
})
export class Settings {
  protected readonly store = inject(PlannerStore);
  protected readonly account = inject(AccountStore);
  protected readonly appearance = inject(Appearance);
  private readonly payments = inject(Payments);
  private readonly router = inject(Router);

  protected readonly themes: { value: Theme; label: string }[] = [
    { value: 'device', label: 'Match device' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
  protected readonly problem = signal('');
  protected readonly form = linkedSignal(() => {
    const profile = this.store.profile();
    return {
      name: this.store.name(),
      day: profile ? String(profile.salaryDay) : '',
      pay: plain(profile?.takeHome),
      savings: plain(profile?.plannedSavings),
    };
  });

  private readonly purchases = signal<Purchase[]>([]);
  protected readonly planText = computed(() => {
    const active = activePurchase(this.purchases(), new Date());
    if (active?.expiresAt)
      return `${OFFERS[active.offer].name}, until ${formatDate(active.expiresAt.slice(0, 10))} ${active.expiresAt.slice(0, 4)}. It does not renew by itself.`;
    if (active) return `${OFFERS[active.offer].name}. Thank you for paying for this.`;
    return environment.paidPlanEnabled
      ? 'You are on the free plan.'
      : 'Everything is free while we test.';
  });

  protected readonly deleting = signal(false);
  protected readonly confirm = signal('');
  protected readonly deleteProblem = signal('');
  protected readonly busy = signal(false);

  constructor() {
    effect(() => {
      if (!this.store.ownerId() || this.store.offline()) return this.purchases.set([]);
      this.payments.purchases().then(
        (list) => this.purchases.set(list),
        () => undefined,
      );
    });
  }

  protected set(change: Partial<ReturnType<typeof this.form>>): void {
    this.form.update((form) => ({ ...form, ...change }));
  }

  protected save(event: Event): void {
    event.preventDefault();
    const { name, day, pay, savings } = this.form();
    const salaryDay = Number(day);
    const takeHome = parseRupees(pay);
    const planned = /^\s*0*\s*$/.test(savings) ? 0 : parseRupees(savings);
    const noPay = !day.trim() && !pay.trim();
    if (!noPay && !(Number.isInteger(salaryDay) && salaryDay >= 1 && salaryDay <= 31))
      return this.problem.set('Enter a salary day from 1 to 31.');
    if (!noPay && takeHome === null)
      return this.problem.set('Write your pay as a number, such as 80,000.');
    if (planned === null)
      return this.problem.set('Write planned savings as a number, such as 10,000.');
    this.problem.set('');
    this.store.saveSettings(
      name.trim(),
      noPay ? null : { salaryDay, takeHome: takeHome!, plannedSavings: planned },
    );
  }

  protected downloadAll(): void {
    const { exportedAt, note } = {
      exportedAt: this.store.today(),
      note: 'Amounts are in paise. 100 paise make 1 rupee.',
    };
    const text = JSON.stringify({ exportedAt, note, ...this.store.exportData() }, null, 2);
    download(`payday-planner-${exportedAt}.json`, text, 'application/json');
  }

  protected downloadExpenses(): void {
    const rows = this.store
      .expenses()
      .map(({ date, note, category, amount }) => [date, note, category, amount / 100]);
    const text = toCsv([['Date', 'Expense', 'Category', 'Amount in rupees'], ...rows]);
    download(`payday-planner-expenses-${this.store.today()}.csv`, text, 'text/csv');
  }

  protected async signOut(): Promise<void> {
    await this.store.sync();
    if (this.store.saveState() === 'problem') {
      this.store.notice.set({
        text: 'Your last changes are not saved yet, so you are still signed in. Try again soon.',
      });
      return;
    }
    await this.account.signOut();
    if (!this.account.account()) void this.router.navigateByUrl('/');
  }

  protected askDelete(): void {
    this.confirm.set('');
    this.deleteProblem.set('');
    this.deleting.set(true);
  }

  protected async deleteAccount(event: Event): Promise<void> {
    event.preventDefault();
    if (this.confirm().trim().toLowerCase() !== 'delete')
      return this.deleteProblem.set('Type the word delete to confirm.');
    if (this.busy()) return;
    this.busy.set(true);
    this.deleteProblem.set('');
    try {
      await this.store.deleteAccount();
      this.deleting.set(false);
      await this.router.navigateByUrl('/');
    } catch {
      this.deleteProblem.set(
        'Your account was not deleted. Check your connection, then try again.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}

function download(name: string, text: string, type: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
