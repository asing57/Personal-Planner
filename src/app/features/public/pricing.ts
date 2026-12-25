import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { OfferId, OFFERS } from '../../core/plan/plan';
import { Payments } from '../../data/payments';
import { AccountStore } from '../../state/account-store';
import { MoneyPipe } from '../../ui/pipes';

@Component({
  selector: 'app-pricing',
  imports: [MoneyPipe, RouterLink],
  template: `
    <div class="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-14">
      <h1>{{ enabled ? 'Pay once. No renewals.' : 'Free while we test' }}</h1>
      <p class="mt-4 max-w-xl text-lg text-soft">
        @if (enabled) {
          Neither price renews by itself, so there is nothing to cancel. Payments run in Razorpay’s
          test mode: no real money moves.
        } @else {
          Everything works without paying. These are the prices we plan to charge later. You cannot
          buy anything yet.
        }
      </p>
      <div class="mt-9 grid gap-5 sm:grid-cols-2">
        @for (id of offers; track id) {
          @let offer = details[id];
          <section class="card flex flex-col !p-7" [attr.aria-labelledby]="'offer-' + id">
            <h2 [id]="'offer-' + id">{{ offer.name }}</h2>
            <p class="figure mt-4 !text-6xl">{{ offer.price | money }}</p>
            <p class="mb-6 mt-3 text-soft">{{ offer.about }}</p>
            @if (enabled) {
              <div class="mt-auto">
                @if (account.account() && !account.blocked()) {
                  <button type="button" class="btn btn-big" [disabled]="!!busy()" (click)="buy(id)">
                    Pay {{ offer.price | money }}
                  </button>
                } @else {
                  <a routerLink="/sign-in" class="btn btn-big">Sign in to buy</a>
                }
              </div>
            }
          </section>
        }
      </div>
      <p class="mt-5 text-lg font-semibold" role="status">{{ message() }}</p>
      <p class="text-lg text-rani" role="alert">{{ problem() }}</p>
      @if (!enabled) {
        <a routerLink="/today" class="btn btn-big mt-3">Open the app</a>
      }
    </div>
  `,
})
export class Pricing {
  protected readonly account = inject(AccountStore);
  private readonly payments = inject(Payments);
  protected readonly enabled = environment.paidPlanEnabled && this.account.available;
  protected readonly offers = environment.offers;
  protected readonly details = OFFERS;
  protected readonly busy = signal<OfferId | null>(null);
  protected readonly message = signal('');
  protected readonly problem = signal('');

  protected async buy(offer: OfferId): Promise<void> {
    if (this.busy()) return;
    this.busy.set(offer);
    this.message.set('');
    this.problem.set('');
    try {
      const result = await this.payments.buy(offer, this.account.account()?.email ?? '');
      this.message.set(
        {
          paid: 'Payment received. Your plan is active.',
          pending: 'Payment received. Your plan becomes active once Razorpay confirms it.',
          closed: 'Payment window closed. Nothing was paid.',
        }[result],
      );
    } catch {
      this.problem.set(
        'The payment could not be confirmed. If money left your account, do not pay again: your plan becomes active once Razorpay confirms it.',
      );
    } finally {
      this.busy.set(null);
    }
  }
}
