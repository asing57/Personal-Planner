import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-terms',
  imports: [RouterLink],
  template: `
    <article class="prose mx-auto px-4 py-8 sm:px-6 lg:py-14">
      <h1>Terms</h1>
      <p class="mt-4 rounded-2xl bg-firozi-wash px-5 py-3 font-semibold">
        Draft, needs lawyer review.
      </p>

      <h2>What this is</h2>
      <p>
        Personal Planner helps you plan your days: tasks, habits, home, people and money. The
        amounts come only from what you type in, so they are as right as your entries.
      </p>

      <h2>What this is not</h2>
      <p>
        It is not a bank, a payment service or a financial adviser. It does not recommend
        investments, loans or products. Decisions about your money are yours.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You must be 18 or older.</li>
        <li>Keep your Google account safe, because it opens your plan.</li>
        <li>Do not try to reach other people’s data, or to overload or break the service.</li>
      </ul>

      <h2>Paying</h2>
      <p>
        During testing everything is free, and payments run in test mode only. Later there may be
        two one-time prices, shown on the <a routerLink="/pricing">pricing page</a>. Neither renews
        by itself. The refund rule must be decided and written here before real payments start.
      </p>

      <h2>If something goes wrong</h2>
      <p>
        We try to keep the service running and your data safe, but cannot promise that it never
        stops. Download your data in Settings whenever you want a copy of your own.
      </p>

      <h2>Ending</h2>
      <p>
        You can delete your account at any time. How your data is handled is on the
        <a routerLink="/privacy">privacy page</a>. Indian law applies.
      </p>
    </article>
  `,
})
export class Terms {}
