import { afterRenderEffect, Component, ElementRef, input, model, viewChild } from '@angular/core';

let nextId = 0;

/** A dialog in the middle of a laptop screen, or at the bottom of a phone. */
@Component({
  selector: 'app-sheet',
  template: `
    <dialog
      #dialog
      class="m-auto mb-0 w-full max-w-xl scroll-pb-24 overflow-y-auto rounded-t-[1.75rem] bg-sheet p-5 text-syahi shadow-2xl backdrop:bg-[#061b22]/60 sm:mb-auto sm:rounded-[1.75rem] sm:p-7"
      style="max-height: 90dvh"
      [attr.aria-labelledby]="id"
      (close)="open.set(false)"
      (click)="closeOnBackdrop($event)"
    >
      @if (open()) {
        <div class="mb-4 flex items-start justify-between gap-4">
          <h2 [id]="id" class="pt-2">{{ heading() }}</h2>
          <button type="button" class="text-btn" (click)="open.set(false)">Close</button>
        </div>
        <ng-content />
      }
    </dialog>
  `,
})
export class Sheet {
  readonly heading = input.required<string>();
  readonly open = model(false);
  protected readonly id = `sheet-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    // After rendering, so the first box already exists and can take the focus.
    afterRenderEffect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) dialog.showModal();
      else if (!this.open() && dialog.open) dialog.close();
    });
  }

  protected closeOnBackdrop(event: MouseEvent): void {
    if (event.target !== this.dialog().nativeElement) return;
    const box = this.dialog().nativeElement.getBoundingClientRect();
    const inside =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;
    if (!inside) this.open.set(false);
  }
}
