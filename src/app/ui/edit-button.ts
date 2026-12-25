import { Component, inject, input } from '@angular/core';
import { LucidePencil } from '@lucide/angular';
import { Editor, EditTarget } from '../state/editor';

/** A quiet pencil. Its spoken name says what it edits. */
@Component({
  selector: 'app-edit',
  imports: [LucidePencil],
  host: { class: '-mr-3 block flex-none' },
  template: `
    <button
      type="button"
      class="grid h-11 w-11 place-items-center rounded-full text-soft transition-colors hover:bg-well hover:text-syahi"
      title="Edit"
      [attr.aria-label]="'Edit ' + name()"
      (click)="editor.open(target())"
    >
      <svg lucidePencil size="16" aria-hidden="true"></svg>
    </button>
  `,
})
export class EditButton {
  readonly target = input.required<EditTarget>();
  readonly name = input.required<string>();
  protected readonly editor = inject(Editor);
}
