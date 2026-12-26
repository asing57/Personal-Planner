import { Component, computed, signal } from '@angular/core';
import { grow } from '../../core/money/growth';
import { rupees } from '../../core/money/money';
import { MoneyHead } from '../../ui/money-head';
import { NumberField } from '../../ui/number-field';
import { MoneyPipe } from '../../ui/pipes';

const WIDTH = 600;
const HEIGHT = 220;

/** What a monthly amount could become. Nothing here is saved or sent. */
@Component({
  selector: 'app-sip',
  imports: [MoneyHead, MoneyPipe, NumberField],
  template: `
    <app-money-head line="What a monthly amount could become" />
    <div class="grid gap-5 lg:grid-cols-12 lg:gap-6">
      <section class="card self-start lg:col-span-4" aria-labelledby="inputs-title">
        <h2 id="inputs-title">Your numbers</h2>
        <div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <app-number
            label="Every month (₹)"
            [value]="monthly()"
            [max]="most"
            (changed)="monthly.set($event)"
          />
          <app-number
            label="To start with (₹)"
            [value]="start()"
            [max]="most"
            (changed)="start.set($event)"
          />
          <app-number
            label="For how many years"
            [value]="years()"
            [min]="1"
            [max]="50"
            [whole]="true"
            (changed)="setYears($event)"
          />
          <app-number
            label="Yearly return you assume (%)"
            [value]="rate()"
            [max]="30"
            (changed)="rate.set($event)"
          />
          <app-number
            label="Yearly price rise you assume (%)"
            [value]="inflation()"
            [max]="20"
            (changed)="inflation.set($event)"
          />
        </div>
      </section>

      <section class="card min-w-0 lg:col-span-8" aria-labelledby="result-title">
        <h2 id="result-title">
          After {{ shown().year }} {{ shown().year === 1 ? 'year' : 'years' }}
        </h2>
        <p class="amount" data-testid="sip-value">{{ shown().value | money: 'short' }}</p>
        <dl class="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
          <div>
            <dt class="flex items-center gap-2 text-[0.9375rem] text-soft">
              <span class="h-2.5 w-2.5 flex-none rounded-full bg-[var(--part-bills)]"></span>You put
              in
            </dt>
            <dd class="mt-0.5 font-display text-2xl">{{ shown().invested | money: 'short' }}</dd>
          </div>
          <div>
            <dt class="flex items-center gap-2 text-[0.9375rem] text-soft">
              <span class="h-2.5 w-2.5 flex-none rounded-full bg-[var(--part-savings)]"></span
              >Growth
            </dt>
            <dd class="mt-0.5 font-display text-2xl">
              {{ shown().value - shown().invested | money: 'short' }}
            </dd>
          </div>
          <div>
            <dt class="text-[0.9375rem] text-soft">Worth in today’s prices</dt>
            <dd class="mt-0.5 font-display text-2xl">{{ shown().today | money: 'short' }}</dd>
          </div>
        </dl>

        <svg
          [attr.viewBox]="'0 0 ' + width + ' ' + height"
          preserveAspectRatio="none"
          class="mt-7 h-52 w-full touch-pan-y overflow-visible"
          aria-hidden="true"
          (pointermove)="point($event)"
          (pointerdown)="point($event)"
          (pointerleave)="year.set(null)"
        >
          <rect [attr.width]="width" [attr.height]="height" fill="transparent" />
          <polygon [attr.points]="area('value')" fill="var(--part-savings)" opacity="0.22" />
          <polygon [attr.points]="area('invested')" fill="var(--part-bills)" opacity="0.2" />
          <polyline
            [attr.points]="line('value')"
            fill="none"
            stroke="var(--part-savings)"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
          <polyline
            [attr.points]="line('invested')"
            fill="none"
            stroke="var(--part-bills)"
            stroke-width="2"
            vector-effect="non-scaling-stroke"
          />
          @if (year() !== null) {
            <line
              [attr.x1]="x(shown().year)"
              [attr.x2]="x(shown().year)"
              y1="0"
              [attr.y2]="height"
              stroke="var(--control)"
              vector-effect="non-scaling-stroke"
            />
          }
        </svg>
        <div class="mt-1.5 flex justify-between text-[0.9375rem] text-soft" aria-hidden="true">
          <span>Now</span><span>{{ years() }} {{ years() === 1 ? 'year' : 'years' }}</span>
        </div>
        <details class="mt-3">
          <summary class="text-btn inline-flex items-center">See each year</summary>
          <div class="mt-1 overflow-x-auto" tabindex="0" role="region" aria-label="Each year">
            <table class="w-full min-w-md text-right">
              <thead class="text-[0.9375rem] text-soft">
                <tr>
                  <th scope="col" class="py-2 text-left font-normal">Year</th>
                  <th scope="col" class="py-2 font-normal">You put in</th>
                  <th scope="col" class="py-2 font-normal">Value</th>
                  <th scope="col" class="py-2 font-normal">Today’s prices</th>
                </tr>
              </thead>
              <tbody class="rows">
                @for (row of rows().slice(1); track row.year) {
                  <tr>
                    <th scope="row" class="py-2 text-left font-normal">{{ row.year }}</th>
                    <td>{{ row.invested | money: 'short' }}</td>
                    <td>{{ row.value | money: 'short' }}</td>
                    <td>{{ row.today | money: 'short' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </details>
        <p class="mt-4 text-soft">
          A sum, not a promise. Real returns go up and down each year. Fees and tax are not taken
          off. Nothing on this screen is saved.
        </p>
      </section>
    </div>
  `,
})
export class Sip {
  /** Ten crore, more than any monthly plan needs. */
  protected readonly most = 100_000_000;
  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;
  protected readonly monthly = signal(5_000);
  protected readonly start = signal(0);
  protected readonly rate = signal(10);
  protected readonly years = signal(15);
  protected readonly inflation = signal(6);
  /** The year under the finger or mouse. Otherwise the last one shows. */
  protected readonly year = signal<number | null>(null);

  protected readonly rows = computed(() =>
    grow({
      start: rupees(this.start()),
      monthly: rupees(this.monthly()),
      rate: this.rate(),
      years: this.years(),
      inflation: this.inflation(),
    }),
  );
  protected readonly shown = computed(() => this.rows()[this.year() ?? this.years()]);
  private readonly top = computed(() =>
    Math.max(1, ...this.rows().map(({ value, invested }) => Math.max(value, invested))),
  );

  protected setYears(years: number): void {
    this.year.set(null);
    this.years.set(years);
  }
  protected x(year: number): number {
    return (year / this.years()) * WIDTH;
  }
  protected line(key: 'value' | 'invested'): string {
    return this.rows()
      .map((row) => `${this.x(row.year)},${HEIGHT - (row[key] / this.top()) * HEIGHT}`)
      .join(' ');
  }
  protected area(key: 'value' | 'invested'): string {
    return `0,${HEIGHT} ${this.line(key)} ${WIDTH},${HEIGHT}`;
  }
  protected point(event: PointerEvent): void {
    const box = (event.currentTarget as SVGElement).getBoundingClientRect();
    const year = Math.round(((event.clientX - box.left) / box.width) * this.years());
    this.year.set(Math.min(this.years(), Math.max(0, year)));
  }
}
