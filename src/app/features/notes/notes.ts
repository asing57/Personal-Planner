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
      <ul class="gap-6 sm:columns-2 xl:columns-3">
        @for (note of notes(); track note.id) {
          <li class="mb-6 break-inside-avoid">
            <button
              type="button"
              class="hued block w-full rounded-[1.25rem] bg-tint-strong/55 p-5 text-left text-deep transition-colors hover:bg-tint-strong/80 lg:p-6"
              [style.--hue]="note.hue"
              [attr.aria-label]="'Edit ' + note.title"
              (click)="open(note.id)"
            >
              @if (note.pinned) {
                <svg lucidePin size="17" class="float-right ml-2 mt-1.5" aria-hidden="true"></svg>
              }
              <span class="block font-display text-[1.375rem] leading-snug">{{ note.title }}</span>
              <span
                class="mt-2 block whitespace-pre-line leading-relaxed"
                style="overflow-wrap: anywhere"
                >{{ note.text }}</span
              >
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
