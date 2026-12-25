import {
  afterNextRender,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { describeDraft, draftProblem } from '../core/quick-add/draft';
import { Entry, newEntry, readLines, retype } from '../core/quick-add/entry';
import { PlannerStore } from '../state/planner-store';
import { DraftFields, KIND_LABELS } from './draft-fields';
import { Sheet } from './sheet';

interface Item {
  entry: Entry;
  keep: boolean;
  open: boolean;
}

/** One box that understands plain words, and "Clear your head" for many lines at once. */
@Component({
  selector: 'app-quick-add',
  imports: [DraftFields, Sheet],
  template: `
    <app-sheet
      [heading]="step() === 'one' ? 'Add to your plan' : 'Clear your head'"
      [(open)]="open"
    >
      @switch (step()) {
        @case ('one') {
          <form class="grid gap-4" novalidate (submit)="saveOne($event)">
            <label class="grid gap-1.5 font-semibold">
              Type it the way you would say it
              <input
                class="field text-lg font-normal"
                autofocus
                autocomplete="off"
                aria-describedby="quick-add-hint"
                [value]="entry().text"
                (input)="type($any($event.target).value)"
              />
            </label>
            @if (entry().text.trim()) {
              <div id="quick-add-hint" role="status">
                <p class="font-[650]" data-testid="understood">{{ describe(entry()) }}</p>
                @if (entryDoubt(entry()); as doubt) {
                  <p class="text-soft">Saved as a plain task unless you change it. {{ doubt }}</p>
                }
              </div>
              <app-draft-fields [(entry)]="entry" [today]="store.today()" />
            } @else {
              <p id="quick-add-hint" class="text-soft">
                For example: Dentist Tue 4pm, Spent 450 lunch, or Rent 18000 on 5th every month.
              </p>
            }
            <p class="text-rani" role="alert">{{ tried() ? problem() || offlineText() : '' }}</p>
            <div class="sheet-actions">
              <button class="btn">
                Add{{ entry().text.trim() ? ' ' + labels[entry().draft.kind].toLowerCase() : '' }}
              </button>
              <button type="button" class="text-btn" (click)="go('write')">
                Clear your head: add many lines
              </button>
            </div>
          </form>
        }
        @case ('write') {
          <div class="grid gap-4">
            <label class="grid gap-1.5 font-semibold">
              Write or paste everything on your mind, one thing on each line
              <textarea
                #lines
                autofocus
                class="field font-normal"
                rows="9"
                [value]="text()"
                (input)="text.set($any($event.target).value)"
              ></textarea>
            </label>
            <p class="text-rani" role="alert">
              {{ tried() && !text().trim() ? 'Write at least one line first.' : '' }}
            </p>
            <div class="sheet-actions">
              <button type="button" class="btn" (click)="review()">Review before saving</button>
              <button type="button" class="text-btn" (click)="go('one')">Add just one thing</button>
            </div>
          </div>
        }
        @case ('review') {
          <p #intro tabindex="-1" class="outline-none">
            Nothing is saved yet. Untick what you do not want, and change what was read wrongly.
          </p>
          <ul class="rows my-3">
            @for (item of items(); track $index) {
              <li class="py-1.5">
                <div class="flex items-start gap-3">
                  <label class="check-row">
                    <input
                      type="checkbox"
                      class="check"
                      [checked]="item.keep"
                      (change)="update($index, { keep: !item.keep })"
                    />
                    <span class="min-w-0 flex-1" [class.text-soft]="!item.keep">
                      {{ item.entry.draft.title || 'No name yet' }}
                      <span class="block text-[0.9375rem] text-soft">{{
                        describe(item.entry)
                      }}</span>
                      @if (entryDoubt(item.entry); as doubt) {
                        <span class="block text-[0.9375rem] text-firozi">{{ doubt }}</span>
                      }
                    </span>
                  </label>
                  <button
                    type="button"
                    class="text-btn mt-1"
                    [attr.aria-expanded]="item.open"
                    [attr.aria-label]="(item.open ? 'Done changing ' : 'Change ') + item.entry.text"
                    (click)="update($index, { open: !item.open })"
                  >
                    {{ item.open ? 'Done' : 'Change' }}
                  </button>
                </div>
                @if (item.open) {
                  <app-draft-fields
                    class="mb-3 mt-1 rounded-lg bg-page p-4"
                    [entry]="item.entry"
                    (entryChange)="update($index, { entry: $event })"
                    [today]="store.today()"
                  />
                }
                @if (tried() && item.keep && problemOf(item.entry); as message) {
                  <p class="pb-2 text-rani">{{ message }}</p>
                }
              </li>
            }
          </ul>
          <p class="text-rani" role="alert">{{ tried() ? listProblem() || offlineText() : '' }}</p>
          <div class="sheet-actions">
            <button type="button" class="btn" (click)="saveMany()">
              Add {{ kept().length }} {{ kept().length === 1 ? 'thing' : 'things' }}
            </button>
            <button type="button" class="text-btn" (click)="go('write')">Back to the text</button>
          </div>
        }
      }
    </app-sheet>
  `,
})
export class QuickAdd {
  readonly open = model(false);
  protected readonly store = inject(PlannerStore);
  private readonly injector = inject(Injector);
  private readonly lines = viewChild<ElementRef<HTMLElement>>('lines');
  private readonly intro = viewChild<ElementRef<HTMLElement>>('intro');

  protected readonly labels = KIND_LABELS;
  protected readonly step = signal<'one' | 'write' | 'review'>('one');
  protected readonly tried = signal(false);

  protected readonly entry = signal<Entry>(newEntry('', this.store.today()));
  protected readonly problem = computed(() =>
    this.entry().text.trim() ? this.problemOf(this.entry()) : 'Write something to add first.',
  );

  /** Shown inside the dialog, because the usual notice sits behind it. */
  protected readonly offlineText = computed(() =>
    this.store.offline()
      ? 'You are offline, so nothing was saved. Try again when you are connected.'
      : '',
  );

  // The pasted text and its review survive closing the dialog, so a long list is never lost.
  protected readonly text = signal('');
  protected readonly items = signal<Item[]>([]);
  protected readonly kept = computed(() => this.items().filter((item) => item.keep));
  protected readonly listProblem = computed(() => {
    if (!this.kept().length) return 'Tick at least one line to add.';
    const count = this.kept().filter((item) => this.problemOf(item.entry)).length;
    if (!count) return '';
    return count === 1 ? 'One line needs a correction.' : `${count} lines need a correction.`;
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      untracked(() => {
        this.entry.set(newEntry('', this.store.today()));
        this.tried.set(false);
        if (!this.text().trim()) this.step.set('one');
      });
    });
  }

  protected describe = (entry: Entry): string => describeDraft(entry.draft, this.store.today());
  protected problemOf = (entry: Entry): string | null =>
    draftProblem(entry.draft, this.store.today());
  /** The reason disappears once the person has chosen a kind. */
  protected entryDoubt = ({ draft, reading }: Entry): string | null =>
    draft.kind === reading.draft.kind ? reading.doubt : null;

  protected type(text: string): void {
    this.tried.set(false);
    this.entry.update((entry) => retype(entry, text, this.store.today()));
  }

  protected saveOne(event: Event): void {
    event.preventDefault();
    this.tried.set(true);
    if (this.problem()) return;
    if (this.store.offline()) return;
    this.store.addDrafts([this.entry().draft]);
    this.open.set(false);
  }

  protected go(step: 'one' | 'write' | 'review'): void {
    this.tried.set(false);
    this.step.set(step);
    const target = { one: null, write: this.lines, review: this.intro }[step];
    // The button that was pressed is gone, so focus moves to the new step.
    if (target) afterNextRender(() => target()?.nativeElement.focus(), { injector: this.injector });
  }

  protected review(): void {
    this.tried.set(true);
    const before = this.items();
    const entries = readLines(
      this.text(),
      this.store.today(),
      before.map((item) => item.entry),
    );
    if (!entries.length) return;
    this.items.set(
      entries.map(
        (entry) =>
          before.find((item) => item.entry === entry) ?? { entry, keep: true, open: false },
      ),
    );
    this.go('review');
  }

  protected update(index: number, change: Partial<Item>): void {
    this.items.update((items) =>
      items.map((item, at) => (at === index ? { ...item, ...change } : item)),
    );
  }

  protected saveMany(): void {
    this.tried.set(true);
    if (this.listProblem()) {
      this.items.update((items) =>
        items.map((item) =>
          item.keep && this.problemOf(item.entry) ? { ...item, open: true } : item,
        ),
      );
      return;
    }
    if (this.store.offline()) return;
    this.store.addDrafts(this.kept().map((item) => item.entry.draft));
    this.text.set('');
    this.items.set([]);
    this.open.set(false);
  }
}
