import { Component, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AccountStore } from '../../state/account-store';

@Component({
  selector: 'app-sign-in',
  imports: [RouterLink],
  template: `
    <div class="mx-auto my-8 w-[calc(100%-2rem)] max-w-lg lg:my-14">
      <div class="card !p-7 lg:!p-10">
        @if (!account.available) {
          <h1>Sign-in is not connected yet</h1>
          <p class="mb-5 mt-2">You can look around with sample data.</p>
          <a routerLink="/today" class="btn">Go to Today</a>
        } @else if (account.status() === 'error') {
          <div role="alert">
            <h1>Sign-in did not load</h1>
            <p class="mb-5 mt-2">Check your connection, then try again.</p>
          </div>
          <button type="button" class="btn" (click)="account.start()">Try again</button>
        } @else if (account.status() === 'loading') {
          <p role="status" class="text-lg">Checking if you are signed in…</p>
        } @else {
          <h1>Sign in to keep your own plan</h1>
          <p class="mb-6 mt-2">Your plan is private to you, on your phone and your laptop.</p>
          <button
            type="button"
            class="btn"
            [disabled]="account.busy()"
            (click)="account.signInWithGoogle()"
          >
            Continue with Google
          </button>
          <p class="mt-4 text-soft">
            Google shares your name, email address and profile picture link with us. You will read
            how your data is used, and choose, before you add anything.
          </p>
          <p class="mt-3 text-rani" role="alert">{{ account.problem() }}</p>

          @if (testSignIn) {
            <div class="mt-8 border-t border-line pt-2">
              <button
                type="button"
                class="text-btn"
                [attr.aria-expanded]="testing()"
                (click)="testing.set(!testing())"
              >
                Use a test account
              </button>
              @if (testing()) {
                <form class="mt-2 grid gap-4" (submit)="signIn($event)">
                  <label class="grid gap-1.5 font-semibold">
                    Email
                    <input
                      type="email"
                      class="field font-normal"
                      autocomplete="username"
                      required
                      [value]="email()"
                      (input)="email.set($any($event.target).value)"
                    />
                  </label>
                  <label class="grid gap-1.5 font-semibold">
                    Password
                    <input
                      type="password"
                      class="field font-normal"
                      autocomplete="current-password"
                      required
                      [value]="password()"
                      (input)="password.set($any($event.target).value)"
                    />
                  </label>
                  <button class="btn btn-quiet justify-self-start" [disabled]="account.busy()">
                    Sign in with test account
                  </button>
                </form>
              }
            </div>
          }
        }
      </div>
    </div>
  `,
})
export class SignIn {
  protected readonly account = inject(AccountStore);
  protected readonly testSignIn = environment.testSignIn;
  protected readonly testing = signal(false);
  protected readonly email = signal('');
  protected readonly password = signal('');

  constructor() {
    const router = inject(Router);
    effect(() => {
      if (this.account.account()) void router.navigateByUrl('/today', { replaceUrl: true });
    });
  }

  protected signIn(event: Event): void {
    event.preventDefault();
    void this.account.signInWithPassword(this.email().trim(), this.password());
  }
}
