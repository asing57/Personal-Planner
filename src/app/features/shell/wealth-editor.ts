import { Component, computed, inject, linkedSignal } from '@angular/core';
import { BUCKETS } from '../../core/money/buckets';
import {
  BucketNumber, hasMaturity, hasRate, hasUnits, Holding, HOLDING_TYPES, HoldingType, MOVE_KINDS,
  MoveKind, MOST,
} from '../../core/money/holdings'; // prettier-ignore
import { formatPaise, Paise, parseRupees } from '../../core/money/money';
import { Editor } from '../../state/editor';
import { PlannerStore } from '../../state/planner-store';
import { MAX_HOLDINGS, WealthStore } from '../../state/wealth-store';
import { Sheet } from '../../ui/sheet';

const MOVE_TEXT: Record<MoveKind, string> = {
  'Put in': 'I put money in',
  'Took out': 'I took money out',
  Income: 'It paid me interest or a dividend',
  Fee: 'A fee was taken from it',
};
const text = (amount: Paise | null | undefined): string =>
  amount === null || amount === undefined ? '' : formatPaise(amount).slice(1);
/** Zero is allowed. Null means it is not an amount. */
const amountOf = (value: string): Paise | null =>
  /^\s*0+\s*$/.test(value) ? 0 : parseRupees(value);
const numberOf = (value: string, decimals: number): number | null => {
  const clean = value.replace(/[₹,%\s]/g, '');
  return new RegExp(`^\\d{1,9}(\\.\\d{1,${decimals}})?$`).test(clean) ? Number(clean) : null;
};

/** The dialogs for something a person owns, and for money going in or out of it. */
@Component({
  selector: 'app-wealth-editor',
  imports: [Sheet],
  template: `
    <app-sheet [heading]="heading()" [open]="!!target()" (openChange)="$event || editor.close()">
      @if (target()?.kind === 'holding') {
        @let item = form();
        <form class="grid gap-5" novalidate (submit)="save($event)">
          <label class="grid gap-1.5 font-semibold">
            What is it?
            <input
              class="field font-normal"
              autofocus
              maxlength="120"
              placeholder="For example: Index fund SIP"
              [value]="item.name"
              (input)="set({ name: $any($event.target).value })"
            />
          </label>
          <div class="grid gap-5 sm:grid-cols-2">
            <label class="grid gap-1.5 font-semibold">
              Type
              <select class="field font-normal" (change)="set({ type: $any($event.target).value })">
                @for (type of types; track type) {
                  <option [value]="type" [selected]="type === item.type">{{ type }}</option>
                }
              </select>
            </label>
            <label class="grid gap-1.5 font-semibold">
              Bank, fund house or broker
              <input
                class="field font-normal"
                maxlength="120"
                [value]="item.provider"
                (input)="set({ provider: $any($event.target).value })"
              />
            </label>
            @if (units()) {
              <label class="grid gap-1.5 font-semibold">
                {{ item.type === 'Gold' ? 'Grams' : 'Units' }}
                <input
                  class="field font-normal"
                  inputmode="decimal"
                  maxlength="16"
                  [value]="item.units"
                  (input)="setUnits({ units: $any($event.target).value })"
                />
              </label>
              <label class="grid gap-1.5 font-semibold">
                Price for one (₹)
                <input
                  class="field font-normal"
                  inputmode="decimal"
                  maxlength="16"
                  [value]="item.price"
                  (input)="setUnits({ price: $any($event.target).value })"
                />
              </label>
            }
            <label class="grid gap-1.5 font-semibold">
              Worth today (₹)
              <input
                class="field font-normal"
                inputmode="decimal"
                maxlength="16"
                [value]="item.value"
                (input)="set({ value: $any($event.target).value })"
              />
            </label>
            <label class="grid gap-1.5 font-semibold">
              You put in (₹)
              <input
                class="field font-normal"
                inputmode="decimal"
                maxlength="16"
                placeholder="Leave empty if not known"
                [value]="item.invested"
                (input)="set({ invested: $any($event.target).value })"
              />
            </label>
            @if (rate()) {
              <label class="grid gap-1.5 font-semibold">
                Interest (% a year)
                <input
                  class="field font-normal"
                  inputmode="decimal"
                  maxlength="6"
                  [value]="item.rate"
                  (input)="set({ rate: $any($event.target).value })"
                />
              </label>
            }
            @if (maturity()) {
              <label class="grid gap-1.5 font-semibold">
                Matures on
                <input
                  type="date"
                  class="field font-normal"
                  [value]="item.matures"
                  (input)="set({ matures: $any($event.target).value })"
                />
              </label>
            }
          </div>
          <label class="grid gap-1.5 font-semibold">
            What is it for?
            <select
              class="field font-normal"
              (change)="set({ purpose: $any($event.target).value })"
            >
              <option value="" [selected]="!item.purpose">Nothing in particular</option>
              @if (store.goals().length) {
                <optgroup label="A goal">
                  @for (goal of store.goals(); track goal.id) {
                    <option [value]="goal.id" [selected]="item.purpose === goal.id">
                      {{ goal.name }}
                    </option>
                  }
                </optgroup>
              }
              <optgroup label="Four Buckets">
                @for (part of buckets; track part.bucket) {
                  <option [value]="part.bucket" [selected]="item.purpose === '' + part.bucket">
                    {{ part.bucket }}. {{ part.name }}
                  </option>
                }
              </optgroup>
            </select>
            @if (forGoal()) {
              <span class="font-normal text-soft">
                Its value is added to what this goal has saved. If you already counted it there,
                lower “Saved so far” in the goal.
              </span>
            }
          </label>
          <details>
            <summary class="text-btn inline-flex items-center">More details</summary>
            <div class="mt-3 grid gap-5 sm:grid-cols-2">
              <label class="grid gap-1.5 font-semibold">
                Started on
                <input
                  type="date"
                  class="field font-normal"
                  [value]="item.start"
                  (input)="set({ start: $any($event.target).value })"
                />
              </label>
              <label class="grid gap-1.5 font-semibold">
                Last 4 digits only
                <input
                  class="field font-normal"
                  maxlength="4"
                  autocomplete="off"
                  placeholder="Of the folio or account"
                  [value]="item.ending"
                  (input)="set({ ending: $any($event.target).value })"
                />
              </label>
              <label class="grid gap-1.5 font-semibold sm:col-span-2">
                Notes
                <textarea
                  class="field font-normal"
                  rows="3"
                  maxlength="2000"
                  [value]="item.notes"
                  (input)="set({ notes: $any($event.target).value })"
                ></textarea>
              </label>
            </div>
          </details>
          @if (saved()) {
            <label class="check-row !min-h-11">
              <input
                type="checkbox"
                class="check"
                [checked]="item.closed"
                (change)="set({ closed: $any($event.target).checked })"
              />
              Closed or sold, so do not count it
            </label>
            @if (yearly() !== null) {
              <p class="text-soft">
                {{ yearly()! < 0 ? 'Down' : 'Up' }} {{ percent(yearly()!) }} a year (XIRR), from the
                dates you noted.
              </p>
            }
          }
          <p class="text-rani" role="alert">{{ problem() }}</p>
          <div class="sheet-actions">
            <button class="btn">Save</button>
            @if (saved(); as old) {
              <button
                type="button"
                class="text-btn"
                (click)="editor.open({ kind: 'move', holdingId: old.id })"
              >
                Note money in or out
              </button>
              <button type="button" class="text-btn !text-rani" (click)="remove(old.id)">
                Remove
              </button>
            }
          </div>
        </form>
      } @else if (target()?.kind === 'move') {
        @let move = moveForm();
        <form class="grid gap-5" novalidate (submit)="saveMove($event)">
          <p class="text-soft">This only keeps a record. Nothing is bought, sold or sent.</p>
          <label class="grid gap-1.5 font-semibold">
            Which one?
            <select
              class="field font-normal"
              autofocus
              (change)="setMove({ holdingId: $any($event.target).value })"
            >
              <option value="" [selected]="!move.holdingId">Choose</option>
              @for (item of wealth.open(); track item.id) {
                <option [value]="item.id" [selected]="item.id === move.holdingId">
                  {{ item.name }}
                </option>
              }
            </select>
          </label>
          <label class="grid gap-1.5 font-semibold">
            What happened?
            <select
              class="field font-normal"
              (change)="setMove({ kind: $any($event.target).value })"
            >
              @for (kind of kinds; track kind) {
                <option [value]="kind" [selected]="kind === move.kind">{{ says[kind] }}</option>
              }
            </select>
          </label>
          <div class="grid gap-5 sm:grid-cols-2">
            <label class="grid gap-1.5 font-semibold">
              Amount (₹)
              <input
                class="field font-normal"
                inputmode="decimal"
                maxlength="16"
                [value]="move.amount"
                (input)="setMove({ amount: $any($event.target).value })"
              />
            </label>
            <label class="grid gap-1.5 font-semibold">
              Date
              <input
                type="date"
                class="field font-normal"
                [max]="store.today()"
                [value]="move.date"
                (input)="setMove({ date: $any($event.target).value })"
              />
            </label>
          </div>
          @if (move.kind !== 'Income') {
            <label class="check-row !min-h-11">
              <input
                type="checkbox"
                class="check"
                [checked]="move.changeValue"
                (change)="setMove({ changeValue: $any($event.target).checked })"
              />
              <span>
                Also change what it is worth
                <span class="block text-[0.9375rem] text-soft"
                  >Leave this off when the value already includes it</span
                >
              </span>
            </label>
          }
          <p class="text-rani" role="alert">{{ problem() }}</p>
          <div class="sheet-actions"><button class="btn">Save</button></div>
        </form>
      }
    </app-sheet>
  `,
})
export class WealthEditor {
  protected readonly editor = inject(Editor);
  protected readonly store = inject(PlannerStore);
  protected readonly wealth = inject(WealthStore);
  protected readonly types = HOLDING_TYPES;
  protected readonly buckets = BUCKETS;
  protected readonly kinds = MOVE_KINDS;
  protected readonly says = MOVE_TEXT;
  protected readonly percent = (value: number): string =>
    `${Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`;

  protected readonly target = computed(() => {
    const target = this.editor.target();
    return target?.kind === 'holding' || target?.kind === 'move' ? target : null;
  });
  protected readonly saved = computed(() => {
    const target = this.target();
    return target?.kind === 'holding' ? this.wealth.find(target.id) : undefined;
  });
  protected readonly heading = computed(() => {
    if (this.target()?.kind === 'move') return 'Money in or out';
    return this.saved() ? 'Edit what you own' : 'Add what you own';
  });
  protected readonly problem = linkedSignal({ source: this.target, computation: () => '' });
  // Starts from what is saved when it opens, and is not disturbed while it is open.
  protected readonly form = linkedSignal<ReturnType<typeof this.target>, ReturnType<typeof formOf>>(
    {
      source: this.target,
      computation: (target) =>
        formOf(target?.kind === 'holding' ? this.wealth.find(target.id) : undefined),
    },
  );
  protected readonly moveForm = linkedSignal({
    source: this.target,
    computation: (target) => ({
      holdingId: (target?.kind === 'move' && target.holdingId) || '',
      kind: 'Put in' as MoveKind,
      amount: '',
      date: this.store.today(),
      changeValue: false,
    }),
  });
  protected readonly units = computed(() => hasUnits(this.form().type));
  protected readonly rate = computed(() => hasRate(this.form().type));
  protected readonly maturity = computed(() => hasMaturity(this.form().type));
  protected readonly forGoal = computed(() => this.form().purpose.length > 1);
  protected readonly yearly = computed(() => {
    const saved = this.saved();
    return saved ? this.wealth.yearlyOf(saved.id) : null;
  });

  protected set(change: Partial<ReturnType<typeof formOf>>): void {
    this.form.update((form) => ({ ...form, ...change }));
  }
  protected setMove(change: Partial<ReturnType<typeof this.moveForm>>): void {
    this.moveForm.update((form) => ({ ...form, ...change }));
  }

  /** Units and a price give the value, so nobody has to multiply. */
  protected setUnits(change: { units?: string; price?: string }): void {
    this.set(change);
    const units = numberOf(this.form().units, 4);
    const price = numberOf(this.form().price, 4);
    if (units !== null && price !== null)
      this.set({ value: text(Math.round(units * price * 100)) });
  }

  protected save(event: Event): void {
    event.preventDefault();
    const form = this.form();
    const say = (problem: string) => this.problem.set(problem);
    if (!form.name.trim()) return say('Give it a name first.');
    const value = amountOf(form.value);
    if (value === null || value > MOST)
      return say('Write what it is worth today as a number, such as 50,000.');
    const invested = form.invested.trim() ? amountOf(form.invested) : null;
    if (form.invested.trim() && invested === null)
      return say('Write what you put in as a number, or leave it empty.');
    const read = (shown: boolean, value: string, decimals: number) =>
      shown && value.trim() ? numberOf(value, decimals) : null;
    const wrong = (shown: boolean, value: string, result: number | null) =>
      shown && !!value.trim() && result === null;
    const rate = read(this.rate(), form.rate, 2);
    if (wrong(this.rate(), form.rate, rate) || (rate ?? 0) > 100)
      return say('Write the interest as a percentage, such as 7.1.');
    const units = read(this.units(), form.units, 4);
    const price = read(this.units(), form.price, 4);
    if (wrong(this.units(), form.units, units) || wrong(this.units(), form.price, price))
      return say('Write units and price as numbers, with at most four decimals.');
    const matures = (this.maturity() && form.matures) || null;
    const start = form.start || null;
    if (start && matures && matures < start)
      return say('It cannot mature before it started. Check both dates.');
    const ending = form.ending.trim();
    if (!/^[A-Za-z0-9]{0,4}$/.test(ending))
      return say('For the folio or account, use only its last 4 letters or digits.');
    const old = this.saved();
    if (!old && this.wealth.all().length >= MAX_HOLDINGS)
      return say(`You can keep up to ${MAX_HOLDINGS}. Remove one first.`);
    const isBucket = /^[1-4]$/.test(form.purpose);
    this.finish(
      this.wealth.save({
        id: old?.id ?? crypto.randomUUID(),
        name: form.name.trim(),
        type: form.type,
        provider: form.provider.trim(),
        ending,
        value,
        invested,
        rate,
        start,
        matures,
        units,
        price,
        notes: form.notes.trim(),
        goalId: form.purpose && !isBucket ? form.purpose : null,
        bucket: isBucket ? (Number(form.purpose) as BucketNumber) : null,
        closed: form.closed,
        asOf: this.store.today(),
      }),
    );
  }

  protected saveMove(event: Event): void {
    event.preventDefault();
    const { holdingId, kind, amount, date, changeValue } = this.moveForm();
    if (!holdingId) return this.problem.set('Choose which one it was.');
    const paise = parseRupees(amount);
    if (paise === null) return this.problem.set('Write the amount as a number, such as 5,000.');
    if (!date || date > this.store.today())
      return this.problem.set('Choose the day it happened, today or earlier.');
    const move = { id: crypto.randomUUID(), holdingId, kind, amount: paise, date };
    this.finish(this.wealth.addMove(move, changeValue && kind !== 'Income'));
  }

  protected remove(id: string): void {
    this.wealth.remove(id);
    this.editor.close();
  }

  private finish(saved: boolean): void {
    if (saved) this.editor.close();
    else this.problem.set('This cannot be saved right now. Try again when you are connected.');
  }
}

function formOf(item: Holding | undefined) {
  return {
    name: item?.name ?? '',
    type: item?.type ?? ('Fixed deposit' as HoldingType),
    provider: item?.provider ?? '',
    ending: item?.ending ?? '',
    value: text(item?.value),
    invested: text(item?.invested),
    rate: String(item?.rate ?? ''),
    start: item?.start ?? '',
    matures: item?.matures ?? '',
    units: String(item?.units ?? ''),
    price: String(item?.price ?? ''),
    notes: item?.notes ?? '',
    /** The id of a goal, the number of a bucket, or empty. */
    purpose: item?.goalId ?? String(item?.bucket ?? ''),
    closed: item?.closed ?? false,
  };
}
