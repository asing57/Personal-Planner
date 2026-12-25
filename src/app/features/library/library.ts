import { Component, computed, inject } from '@angular/core';
import { LucidePlus } from '@lucide/angular';
import { ShelfItem } from '../../data/life';
import { Editor } from '../../state/editor';
import { LifeStore } from '../../state/life-store';
import { PageHead } from '../../ui/page-head';
import { Cover } from './cover';

@Component({
  selector: 'app-library',
  imports: [Cover, LucidePlus, PageHead],
  template: `
    <app-page-head path="library" [memoryOnly]="true">
      <button type="button" class="btn" (click)="open(null)">Add a title</button>
    </app-page-head>
    @if (life.shelf().length) {
      <section aria-labelledby="now-title">
        <h2 id="now-title" class="mb-3">Now</h2>
        <ul class="grid gap-5 md:grid-cols-2 lg:gap-6 xl:grid-cols-3">
          @for (item of place('Now'); track item.id) {
            <li class="card flex gap-4">
              <button
                type="button"
                class="flex-none rounded-lg"
                [attr.aria-label]="'Edit ' + item.title"
                (click)="open(item.id)"
              >
                <app-cover class="w-20" [item]="item" />
              </button>
              <div class="hued flex min-w-0 flex-1 flex-col" [style.--hue]="item.hue">
                <h3 style="overflow-wrap: anywhere">{{ item.title }}</h3>
                <p class="text-[0.9375rem] text-soft">{{ item.by }}</p>
                @if (item.total) {
                  <div class="mt-auto pt-3">
                    <p class="text-[0.9375rem]">
                      {{ item.at }} of {{ item.total }} {{ unit(item) }}
                    </p>
                    <div class="mt-1.5 flex items-center gap-3">
                      <span
                        class="h-1.5 flex-1 overflow-hidden rounded-full bg-tint-strong"
                        aria-hidden="true"
                      >
                        <span
                          class="block h-full rounded-full bg-paper transition-[width] duration-700"
                          [style.width.%]="(item.at / item.total) * 100"
                        ></span>
                      </span>
                      <button
                        type="button"
                        class="flex h-11 items-center gap-0.5 rounded-full bg-tint px-3.5 font-semibold text-deep active:scale-95"
                        [attr.aria-label]="
                          'Add ' + step(item) + ' ' + unit(item) + ' to ' + item.title
                        "
                        (click)="forward(item)"
                      >
                        <svg lucidePlus size="16" aria-hidden="true"></svg>{{ step(item) }}
                      </button>
                    </div>
                  </div>
                }
              </div>
            </li>
          } @empty {
            <li class="text-soft">Nothing on the go. Pick one from the shelf below.</li>
          }
        </ul>
      </section>
      @for (shelf of shelves(); track shelf.name) {
        <section class="mt-12" [attr.aria-labelledby]="shelf.name">
          <h2 [id]="shelf.name">{{ shelf.name }}</h2>
          <ul class="mt-3 flex flex-wrap items-end gap-x-6 gap-y-8 px-2 sm:px-5">
            @for (item of shelf.items; track item.id) {
              <li class="relative">
                <button
                  type="button"
                  class="block transition-transform duration-200 hover:-translate-y-1"
                  [attr.aria-label]="'Edit ' + item.title"
                  (click)="open(item.id)"
                >
                  <app-cover class="w-28 sm:w-32" [item]="item" [titled]="true" />
                </button>
              </li>
            }
          </ul>
          <div
            class="h-1.5 rounded-full"
            style="
              background: light-dark(oklch(0.84 0.025 75), oklch(0.4 0.02 70));
            "
            aria-hidden="true"
          ></div>
        </section>
      }
    } @else {
      <div class="card max-w-2xl">
        <p class="mb-5 text-lg">
          Keep what you are reading, watching and learning, and where you stopped. Add what friends
          recommend, so you have an answer to “what next?”.
        </p>
        <button type="button" class="btn" (click)="open(null)">Add the first title</button>
      </div>
    }
  `,
})
export class Library {
  protected readonly life = inject(LifeStore);
  private readonly editor = inject(Editor);
  protected place = (name: string): ShelfItem[] =>
    this.life.shelf().filter((item) => item.place === name);
  protected readonly shelves = computed(() =>
    ['Next', 'Finished']
      .map((name) => ({ name, items: this.place(name) }))
      .filter(({ items }) => items.length),
  );

  protected unit = ({ kind }: ShelfItem): string =>
    kind === 'Book' ? 'pages' : kind === 'Course' ? 'lessons' : 'parts';
  protected step = ({ kind }: ShelfItem): number => (kind === 'Book' ? 10 : 1);

  protected forward(item: ShelfItem): void {
    const at = Math.min(item.total, item.at + this.step(item));
    const finished = at === item.total;
    this.life.save(
      'shelf',
      { ...item, at, place: finished ? 'Finished' : item.place },
      finished ? `Finished “${item.title}”` : undefined,
    );
  }
  protected open(id: string | null): void {
    this.editor.open({ kind: 'life', list: 'shelf', id });
  }
}
