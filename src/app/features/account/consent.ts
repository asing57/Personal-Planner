import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountStore } from '../../state/account-store';

/** Shown in place of the app until a signed-in person agrees to the notice. */
@Component({
  selector: 'app-consent',
  imports: [RouterLink],
  template: `
    @if (account.consent() === 'checking') {
      <p role="status" class="py-16 text-lg">Opening your account…</p>
    } @else if (account.consent() === 'error') {
      <div role="alert" class="max-w-prose py-12">
        <h1>Your account did not load</h1>
        <p class="mb-5 mt-2">Nothing has been lost. Check your connection, then try again.</p>
        <button type="button" class="btn" (click)="account.checkConsent()">Try again</button>
      </div>
    } @else {
      <div class="card mx-auto my-2 max-w-3xl !p-6 lg:!p-10">
        <h1>Before you start: your data</h1>
        <p class="mt-3 rounded-lg bg-firozi-wash px-4 py-2.5">
          Draft, needs lawyer review. This notice is for testing only.
        </p>
        <h2 class="mt-6">What we store, and why</h2>
        <dl class="rows mt-1">
          @for (item of stored; track item.what) {
            <div class="py-2.5">
              <dt class="font-semibold">{{ item.what }}</dt>
              <dd class="text-soft">{{ item.why }}</dd>
            </div>
          }
        </dl>
        <h2 class="mt-6">What we do not do</h2>
        <p class="mt-1">
          We do not sell your data, show adverts, or connect to your bank. Your money, mood,
          journal, health, food choices, notes and people never go into logs or usage counts.
        </p>
        <h2 class="mt-6">Who can see it</h2>
        <p class="mt-1">
          Other users cannot open your plan. While Planora is being tested, the person who runs it
          can open saved plans in the database.
        </p>
        <h2 class="mt-6">Your choice</h2>
        <p class="mt-1">
          Your data is kept with Supabase, in Mumbai. This browser also keeps a copy, so you can
          read your plan offline. You can download everything, or stop and delete your account, in
          Settings at any time. Read more on the
          <a routerLink="/privacy" class="text-firozi underline underline-offset-4">privacy page</a
          >.
        </p>
        <label class="check-row mt-5">
          <input
            type="checkbox"
            class="check"
            [checked]="agreed()"
            (change)="agreed.set(!agreed())"
          />
          <span>I am 18 or older, and I agree to my data being used in this way.</span>
        </label>
        <p class="text-rani" role="alert">
          {{ tried() && !agreed() ? 'Tick the box to agree, or sign out.' : account.problem() }}
        </p>
        <div class="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" class="btn" [disabled]="account.busy()" (click)="agree()">
            Agree and continue
          </button>
          <button
            type="button"
            class="text-btn"
            [disabled]="account.busy()"
            (click)="account.signOut()"
          >
            Do not agree, sign out
          </button>
        </div>
      </div>
    }
  `,
})
export class Consent {
  protected readonly account = inject(AccountStore);
  protected readonly agreed = signal(false);
  protected readonly tried = signal(false);
  protected readonly stored = [
    {
      what: 'Name, email address and profile picture link',
      why: 'To sign you in and greet you. Google sends the picture link, but we do not use it.',
    },
    {
      what: 'Pay, bills, expenses and savings',
      why: 'To work out what is safe to spend. You type these in yourself.',
    },
    {
      what: 'What you own and your plan for later',
      why: 'To show totals and remind you of dates. Optional. Never write a full account number.',
    },
    {
      what: 'Tasks, events, habits and goals',
      why: 'To show your day and your week.',
    },
    { what: 'Journal and mood', why: 'So you can look back. Both are optional.' },
    {
      what: 'Health: water, steps, sleep and workouts',
      why: 'To show your week. You type these in yourself, and all of them are optional.',
    },
    {
      what: 'Meals, shopping, chores, renewals, notes and library',
      why: 'To keep your daily life in one place.',
    },
    {
      what: 'Your usual day: when you wake, sleep, work, exercise and eat',
      why: 'To suggest meal times. Optional.',
    },
    {
      what: 'What you eat and the foods you avoid',
      why: 'To choose food ideas that suit you. Optional. An allergy is a health detail.',
    },
    {
      what: 'People you add: a name, birthday without the year, and when you last spoke',
      why: 'To remind you. Add only what they would be happy for you to note down.',
    },
    { what: 'The days you open the app', why: 'To count how many people keep using it.' },
  ];

  protected agree(): void {
    this.tried.set(true);
    if (this.agreed()) void this.account.agree();
  }
}
