import { Component, computed, inject, linkedSignal } from '@angular/core';
import { HUES } from '../../core/life/habit-look';
import { AISLES, SHELF_KINDS, SHELF_PLACES } from '../../data/life';
import { Editor } from '../../state/editor';
import { LifeItem, LifeKind, LifeStore } from '../../state/life-store';
import { PlannerStore } from '../../state/planner-store';
import { Sheet } from '../../ui/sheet';

interface Field {
  key: string;
  label: string;
  type: 'text' | 'long' | 'number' | 'date' | 'birthday' | 'choice' | 'colour' | 'tick';
  placeholder?: string;
  options?: readonly { value: string | number; label: string }[];
  required?: boolean;
  /** Message when a number is missing or wrong. */
  min?: number;
}
type Form = Record<string, unknown>;

const same = (values: readonly string[]) => values.map((value) => ({ value, label: value }));
const OFTEN = [
  { value: 1, label: 'Every day' },
  { value: 2, label: 'Every 2 days' },
  { value: 3, label: 'Every 3 days' },
  { value: 7, label: 'Every week' },
  { value: 14, label: 'Every 2 weeks' },
  { value: 30, label: 'Every month' },
  { value: 90, label: 'Every 3 months' },
];

/** What each list is called and what it asks for. One form serves them all. */
const FORMS: Record<LifeKind, { one: string; fields: Field[]; blank: (today: string) => Form }> = {
  workouts: {
    one: 'workout',
    blank: (today) => ({ title: '', date: today, minutes: 30 }),
    fields: [
      { key: 'title', label: 'What did you do?', type: 'text', placeholder: 'Morning run', required: true },
      { key: 'minutes', label: 'Minutes', type: 'number', min: 1 },
      { key: 'date', label: 'Date', type: 'date' },
    ],
  },
  shopping: {
    one: 'item',
    blank: () => ({ title: '', aisle: 'Other', done: false }),
    fields: [
      { key: 'title', label: 'What to buy', type: 'text', placeholder: 'Tomatoes, 1 kg', required: true },
      { key: 'aisle', label: 'Where in the shop', type: 'choice', options: same(AISLES) },
    ],
  },
  chores: {
    one: 'chore',
    blank: () => ({ title: '', every: 7, last: null }),
    fields: [
      { key: 'title', label: 'Chore', type: 'text', placeholder: 'Clean the fridge', required: true },
      { key: 'every', label: 'How often', type: 'choice', options: OFTEN },
      { key: 'last', label: 'Last done, if you know', type: 'date' },
    ],
  },
  renewals: {
    one: 'renewal',
    blank: () => ({ title: '', date: '' }),
    fields: [
      { key: 'title', label: 'What runs out', type: 'text', placeholder: 'Bike insurance', required: true },
      { key: 'date', label: 'Date', type: 'date', required: true },
    ],
  },
  people: {
    one: 'person',
    blank: () => ({ name: '', relation: '', birthday: '', every: 0, last: null }),
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'relation', label: 'Who they are to you', type: 'text', placeholder: 'College friend' },
      { key: 'birthday', label: 'Birthday', type: 'birthday' },
      { key: 'every', label: 'Remind me to talk', type: 'choice', options: [{ value: 0, label: 'No reminder' }, ...OFTEN] },
    ],
  },
  notes: {
    one: 'note',
    blank: () => ({ title: '', text: '', hue: 82, pinned: false }),
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'text', label: 'Note', type: 'long' },
      { key: 'hue', label: 'Colour', type: 'colour' },
      { key: 'pinned', label: 'Keep at the top', type: 'tick' },
    ],
  },
  shelf: {
    one: 'title',
    blank: () => ({ title: '', by: '', kind: 'Book', place: 'Next', at: 0, total: 0, hue: 232 }),
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'by', label: 'By, or a word about it', type: 'text' },
      { key: 'kind', label: 'Kind', type: 'choice', options: same(SHELF_KINDS) },
      { key: 'place', label: 'Shelf', type: 'choice', options: same(SHELF_PLACES) },
      { key: 'at', label: 'Finished so far', type: 'number', min: 0 },
      { key: 'total', label: 'Pages or episodes in all', type: 'number', min: 0 },
      { key: 'hue', label: 'Colour of the cover', type: 'colour' },
    ],
  },
}; // prettier-ignore

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('en-IN', { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, i, 1)),
);
const HUE_NAMES: Record<number, string> = {
  232: 'Sky blue', 38: 'Orange', 158: 'Green', 300: 'Violet', 82: 'Yellow', 262: 'Indigo',
  8: 'Pink', 195: 'Teal',
}; // prettier-ignore

/** The dialog for the daily-life lists: chores, people, notes and the rest. */
@Component({
  selector: 'app-life-editor',
  imports: [Sheet],
  template: `
    <app-sheet [heading]="heading()" [open]="!!target()" (openChange)="$event || editor.close()">
      @if (spec(); as spec) {
        <form class="grid gap-4" novalidate (submit)="save($event)">
          @for (field of spec.fields; track field.key; let first = $first) {
            @switch (field.type) {
              @case ('birthday') {
                <fieldset>
                  <legend class="mb-1.5 font-semibold">{{ field.label }}</legend>
                  <div class="grid grid-cols-[5.5rem_1fr] gap-3">
                    <input
                      class="field"
                      inputmode="numeric"
                      maxlength="2"
                      placeholder="Day"
                      aria-label="Day of the month"
                      [value]="birthDay()"
                      (input)="setBirthday($any($event.target).value, birthMonth())"
                    />
                    <select
                      class="field"
                      aria-label="Month"
                      (change)="setBirthday(birthDay(), $any($event.target).value)"
                    >
                      <option value="" [selected]="!birthMonth()">Month</option>
                      @for (month of months; track month; let i = $index) {
                        <option [value]="i + 1" [selected]="+birthMonth() === i + 1">
                          {{ month }}
                        </option>
                      }
                    </select>
                  </div>
                </fieldset>
              }
              @case ('colour') {
                <fieldset>
                  <legend class="mb-1.5 font-semibold">{{ field.label }}</legend>
                  <div class="flex flex-wrap gap-2">
                    @for (hue of hues; track hue) {
                      <label
                        class="hued grid h-11 w-11 place-items-center rounded-xl bg-paper ring-offset-3 ring-offset-sheet has-checked:ring-3 has-checked:ring-syahi has-focus-visible:outline-3 has-focus-visible:outline-offset-5 has-focus-visible:outline-firozi"
                        [style.--hue]="hue"
                      >
                        <input
                          type="radio"
                          name="hue"
                          class="sr-only"
                          [attr.aria-label]="hueNames[hue]"
                          [checked]="form()[field.key] === hue"
                          (change)="set(field.key, hue)"
                        />
                      </label>
                    }
                  </div>
                </fieldset>
              }
              @case ('tick') {
                <label class="check-row !min-h-11">
                  <input
                    type="checkbox"
                    class="check"
                    [checked]="form()[field.key]"
                    (change)="set(field.key, $any($event.target).checked)"
                  />
                  {{ field.label }}
                </label>
              }
              @default {
                <label class="grid gap-1.5 font-semibold">
                  {{ field.label }}
                  @switch (field.type) {
                    @case ('long') {
                      <textarea
                        class="field font-normal"
                        rows="6"
                        maxlength="2000"
                        [value]="form()[field.key]"
                        (input)="set(field.key, $any($event.target).value)"
                      ></textarea>
                    }
                    @case ('choice') {
                      <select
                        class="field font-normal"
                        (change)="choose(field, $any($event.target).selectedIndex)"
                      >
                        @for (option of field.options; track option.value) {
                          <option [selected]="option.value === form()[field.key]">
                            {{ option.label }}
                          </option>
                        }
                      </select>
                    }
                    @default {
                      <input
                        class="field font-normal"
                        [attr.autofocus]="first ? '' : null"
                        [type]="field.type === 'date' ? 'date' : 'text'"
                        [attr.inputmode]="field.type === 'number' ? 'numeric' : null"
                        maxlength="120"
                        [placeholder]="field.placeholder ?? ''"
                        [value]="form()[field.key] ?? ''"
                        (input)="set(field.key, $any($event.target).value)"
                      />
                    }
                  }
                </label>
              }
            }
          }
          <p class="text-rani" role="alert">{{ problem() }}</p>
          <div class="sheet-actions">
            <button class="btn">Save {{ spec.one }}</button>
            @if (target()!.id) {
              <button type="button" class="text-btn !text-rani" (click)="remove()">
                Remove {{ spec.one }}
              </button>
            }
          </div>
        </form>
      }
    </app-sheet>
  `,
})
export class LifeEditor {
  protected readonly editor = inject(Editor);
  private readonly life = inject(LifeStore);
  private readonly store = inject(PlannerStore);
  protected readonly hues = HUES;
  protected readonly hueNames = HUE_NAMES;
  protected readonly months = MONTHS;

  protected readonly target = computed(() => {
    const target = this.editor.target();
    return target?.kind === 'life' ? target : null;
  });
  protected readonly spec = computed(() => {
    const target = this.target();
    return target && FORMS[target.list];
  });
  protected readonly heading = computed(() => {
    const one = this.spec()?.one ?? '';
    if (this.target()?.id) return `Edit ${one}`;
    return `Add ${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}`;
  });
  protected readonly problem = linkedSignal({ source: this.target, computation: () => '' });
  // Starts from what is saved when it opens, and is not disturbed while it is open.
  protected readonly form = linkedSignal<ReturnType<typeof this.target>, Form>({
    source: this.target,
    computation: (target) => {
      if (!target) return {};
      const saved = target.id && this.life.find(target.list, target.id);
      return saved ? { ...saved } : FORMS[target.list].blank(this.store.today());
    },
  });
  protected readonly birthDay = linkedSignal({
    source: this.target,
    computation: () => String(Number(this.birthdayPart(1)) || ''),
  });
  protected readonly birthMonth = linkedSignal({
    source: this.target,
    computation: () => String(Number(this.birthdayPart(0)) || ''),
  });
  private birthdayPart = (index: number): string =>
    String(this.form()['birthday'] ?? '').split('-')[index] ?? '';

  protected set(key: string, value: unknown): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }
  protected choose(field: Field, index: number): void {
    this.set(field.key, field.options![index].value);
  }
  protected setBirthday(day: string, month: string): void {
    this.birthDay.set(day);
    this.birthMonth.set(month);
  }

  protected save(event: Event): void {
    event.preventDefault();
    const target = this.target()!;
    const item: Form = { ...this.form() };
    for (const field of this.spec()!.fields) {
      const value = item[field.key];
      if (typeof value === 'string') item[field.key] = value.trim();
      if (field.required && !item[field.key])
        return this.problem.set(`Fill in “${field.label}” first.`);
      if (field.type === 'number') {
        const number = Number(value || 0);
        if (!Number.isInteger(number) || number < field.min! || number > 100_000)
          return this.problem.set(`Write “${field.label}” as a whole number.`);
        item[field.key] = number;
      }
      if (field.key === 'last') item['last'] ||= null;
      if (field.key === 'date' && !item['date']) return this.problem.set('Choose a date.');
    }
    if (target.list === 'people') {
      const [day, month] = [Number(this.birthDay()), Number(this.birthMonth())];
      const none = !this.birthDay().trim() && !month;
      const longest = new Date(Date.UTC(2024, month, 0)).getUTCDate();
      if (!none && !(Number.isInteger(day) && day >= 1 && month && day <= longest))
        return this.problem.set('Give the birthday a day and a month, or leave both empty.');
      const two = (value: number) => String(value).padStart(2, '0');
      item['birthday'] = none ? '' : `${two(month)}-${two(day)}`;
    }
    const saved = this.life.save(target.list, {
      ...item,
      id: target.id ?? crypto.randomUUID(),
    } as LifeItem);
    if (saved) this.editor.close();
    else this.problem.set('This cannot be saved right now. Try again when you are connected.');
  }

  protected remove(): void {
    const target = this.target()!;
    const form = this.form();
    this.life.remove(target.list, target.id!, String(form['title'] ?? form['name']));
    this.editor.close();
  }
}
