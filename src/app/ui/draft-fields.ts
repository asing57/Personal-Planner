import { Component, computed, input, linkedSignal, model } from '@angular/core';
import { formatDate, IsoDate } from '../core/dates/dates';
import { nextDue } from '../core/money/cycle';
import { BILL_KINDS, CATEGORIES } from '../core/money/kinds';
import { formatPaise, Paise, parseRupees } from '../core/money/money';
import { Draft, DRAFT_KINDS, DraftKind } from '../core/quick-add/draft';
import { Entry, switchKind } from '../core/quick-add/entry';

export const KIND_LABELS: Record<DraftKind, string> = {
  task: 'Task',
  event: 'Event',
  expense: 'Expense',
  bill: 'Bill',
};

let nextId = 0;
const asText = (amount: Paise | null): string => (amount ? formatPaise(amount).slice(1) : '');
const numberOrNull = (text: string): number | null => (text.trim() ? Number(text) : null);

/** Shows what quick add understood, with every part open to correction. */
@Component({
  selector: 'app-draft-fields',
  host: { class: 'grid gap-4' },
  template: `
    @let draft = entry().draft;
    @if (!lockKind()) {
      <fieldset>
        <legend class="mb-1.5 font-semibold">Save it as</legend>
        <div class="flex flex-wrap gap-2">
          @for (kind of kinds; track kind) {
            <label class="choice">
              <input
                type="radio"
                class="sr-only"
                [name]="id + '-kind'"
                [checked]="draft.kind === kind"
                (change)="setKind(kind)"
              />
              {{ labels[kind] }}
            </label>
          }
        </div>
      </fieldset>
    }
    <label class="grid gap-1.5 font-semibold">
      Name
      <input
        class="field font-normal"
        maxlength="120"
        [value]="draft.title"
        (input)="set({ title: $any($event.target).value })"
      />
    </label>
    <div class="grid grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))] gap-3">
      @if (draft.kind === 'expense' || draft.kind === 'bill') {
        <label class="grid min-w-0 content-start gap-1.5 font-semibold">
          Amount in ₹
          <input
            class="field font-normal"
            inputmode="decimal"
            [value]="amountText()"
            (input)="setAmount($any($event.target).value)"
          />
        </label>
      }
      @if (draft.kind === 'expense') {
        <label class="grid min-w-0 content-start gap-1.5 font-semibold">
          Category
          <select class="field font-normal" (change)="set({ category: $any($event.target).value })">
            @for (option of categories; track option) {
              <option [selected]="option === draft.category">{{ option }}</option>
            }
          </select>
        </label>
      }
      @if (draft.kind === 'bill') {
        <label class="grid min-w-0 content-start gap-1.5 font-semibold">
          Type
          <select class="field font-normal" (change)="set({ billKind: $any($event.target).value })">
            @for (option of billKinds; track option) {
              <option [selected]="option === draft.billKind">{{ option }}</option>
            }
          </select>
        </label>
        <label class="grid min-w-0 content-start gap-1.5 font-semibold">
          Day of the month
          <input
            type="number"
            min="1"
            max="31"
            class="field font-normal"
            [value]="draft.dueDay ?? ''"
            (input)="set({ dueDay: toNumber($any($event.target).value) })"
          />
        </label>
        @if (draft.billKind === 'Card bill') {
          <label class="grid min-w-0 content-start gap-1.5 font-semibold">
            Already logged in ₹
            <input
              class="field font-normal"
              inputmode="decimal"
              [value]="loggedText()"
              (input)="setLogged($any($event.target).value)"
            />
          </label>
        }
      } @else {
        <label class="grid min-w-0 content-start gap-1.5 font-semibold">
          Day
          <input
            type="date"
            class="field font-normal"
            [value]="draft.date"
            (input)="set({ date: $any($event.target).value })"
          />
        </label>
      }
      @if (draft.kind === 'event') {
        <label class="grid min-w-0 content-start gap-1.5 font-semibold">
          Starts at
          <input
            type="time"
            class="field font-normal"
            [value]="clock()"
            (input)="setClock($any($event.target).value)"
          />
        </label>
        <label class="grid min-w-0 content-start gap-1.5 font-semibold">
          Minutes
          <input
            type="number"
            min="1"
            class="field font-normal"
            [value]="draft.minutes ?? ''"
            (input)="set({ minutes: toNumber($any($event.target).value) })"
          />
        </label>
      }
    </div>
    @if (firstDue(); as first) {
      <p class="text-soft">First due {{ first }}, then every month.</p>
    }
    @if (draft.kind === 'bill' && draft.billKind === 'Card bill') {
      <p class="text-soft">Card spending you already logged here is not subtracted again.</p>
    }
  `,
})
export class DraftFields {
  readonly entry = model.required<Entry>();
  readonly today = input.required<IsoDate>();
  /** Something that already exists stays what it is. */
  readonly lockKind = input(false);

  protected readonly id = `draft-${nextId++}`;
  protected readonly kinds = DRAFT_KINDS;
  protected readonly labels = KIND_LABELS;
  protected readonly categories = CATEGORIES;
  protected readonly billKinds = BILL_KINDS;
  protected readonly toNumber = numberOrNull;

  // The boxes keep exactly what was typed, such as "1," while the draft holds paise.
  protected readonly amountText = linkedSignal<Paise | null, string>({
    source: () => this.entry().draft.amount,
    computation: (amount, previous) =>
      previous && parseRupees(previous.value) === amount ? previous.value : asText(amount),
  });
  protected readonly loggedText = linkedSignal<Paise | null, string>({
    source: () => this.entry().draft.alreadyLogged,
    computation: (amount, previous) =>
      previous && readLogged(previous.value) === amount ? previous.value : asText(amount),
  });
  protected readonly clock = computed(() => {
    const { start } = this.entry().draft;
    if (start === null) return '';
    const two = (value: number) => String(value).padStart(2, '0');
    return `${two(Math.floor(start / 60))}:${two(start % 60)}`;
  });
  protected readonly firstDue = computed(() => {
    const { kind, dueDay } = this.entry().draft;
    if (this.lockKind() || kind !== 'bill' || !dueDay || dueDay < 1 || dueDay > 31 || dueDay % 1)
      return '';
    const first = nextDue(dueDay, this.today());
    return `${formatDate(first)} ${first.slice(0, 4)}`;
  });

  protected set(change: Partial<Draft>): void {
    this.entry.update((entry) => ({ ...entry, draft: { ...entry.draft, ...change } }));
  }

  protected setKind(kind: DraftKind): void {
    this.entry.update((entry) => switchKind(entry, kind, this.today()));
  }

  protected setAmount(text: string): void {
    this.amountText.set(text);
    this.set({ amount: parseRupees(text) });
  }

  protected setLogged(text: string): void {
    this.loggedText.set(text);
    this.set({ alreadyLogged: readLogged(text) });
  }

  protected setClock(text: string): void {
    const [hours, minutes] = text.split(':').map(Number);
    this.set({ start: text ? hours * 60 + minutes : null });
  }
}

/** Empty or 0 means nothing was logged. Null means it is not an amount. */
const readLogged = (text: string): Paise | null =>
  /^\s*0*\s*$/.test(text) ? 0 : parseRupees(text);
