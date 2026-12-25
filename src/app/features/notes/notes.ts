import { Component, computed, inject, signal } from '@angular/core';
import { LucidePin } from '@lucide/angular';
import { search } from '../../core/search/search';
import { Editor } from '../../state/editor';
import { LifeStore } from '../../state/life-store';
import { PageHead } from '../../ui/page-head';

@Component({
  selector: 'app-notes',
  imports: [LucidePin, PageHead],
  template: `
    <app-page-head path="notes" [memoryOnly]="true">
      <button type="button" class="btn" (click)="open(null)">Write a note</button>
    </app-page-head>
    @if (life.notes().length) {
      <label class="mb-5 block max-w-md">
        <span class="sr-only">Find in notes</span>
        <input
          type="search"
          class="field"
          placeholder="Find in notes"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </label>
      <ul class="gap-4 sm:columns-2 xl:columns-3">
        @for (note of notes(); track note.id) {
          <li class="mb-4 break-inside-avoid">
            <button
              type="button"
              class="hued relative block w-full overflow-hidden rounded-3xl bg-tint p-5 pb-7 text-left text-deep transition-transform duration-200 hover:-translate-y-1"
              [style.--hue]="note.hue"
              [attr.aria-label]="'Edit ' + note.title"
              (click)="open(note.id)"
            >
              @if (note.pinned) {
                <svg
                  lucidePin
                  size="19"
                  class="float-right ml-2 mt-1 rotate-12"
                  aria-hidden="true"
                ></svg>
              }
              <span class="block font-display text-xl font-[640] leading-snug">{{
                note.title
              }}</span>
              <span
                class="mt-2 block whitespace-pre-line leading-relaxed"
                style="overflow-wrap: anywhere"
                >{{ note.text }}</span
              >
              <!-- A folded corner -->
              <span
                class="absolute bottom-0 right-0 h-7 w-7 rounded-tl-xl bg-tint-strong"
                style="clip-path: polygon(0 0, 100% 0, 0 100%)"
                aria-hidden="true"
              ></span>
              <span
                class="absolute bottom-0 right-0 h-7 w-7 bg-page"
                style="clip-path: polygon(100% 0, 100% 100%, 0 100%)"
                aria-hidden="true"
              ></span>
            </button>
          </li>
        } @empty {
          <li role="status">No note matches “{{ query().trim() }}”.</li>
        }
      </ul>
    } @else {
      <div class="card max-w-2xl">
        <p class="mb-5 text-lg">
          For lists, ideas and things people told you. Pick a colour, and pin the ones you need
          every day.
        </p>
        <button type="button" class="btn" (click)="open(null)">Write the first note</button>
      </div>
    }
  `,
})
export class Notes {
  protected readonly life = inject(LifeStore);
  private readonly editor = inject(Editor);
  protected readonly query = signal('');
  protected readonly notes = computed(() => {
    if (!this.query().trim()) return this.life.notes();
    const list = this.life
      .notes()
      .map(({ id, title, text }) => ({ kind: 'note', id, title, extra: text }));
    const found = new Set(search(list, this.query()).map(({ id }) => id));
    return this.life.notes().filter(({ id }) => found.has(id));
  });

  protected open(id: string | null): void {
    this.editor.open({ kind: 'life', list: 'notes', id });
  }
}
