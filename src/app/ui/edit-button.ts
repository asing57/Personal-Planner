import { Component, inject, input } from '@angular/core';
import { Editor, EditTarget } from '../state/editor';

@Component({
  selector: 'app-edit',
  template: `
    <button
      type="button"
      class="text-btn text-[0.9375rem]"
      [attr.aria-label]="'Edit ' + name()"
      (click)="editor.open(target())"
    >
      Edit
    </button>
  `,
})
export class EditButton {
  readonly target = input.required<EditTarget>();
  readonly name = input.required<string>();
  protected readonly editor = inject(Editor);
}
