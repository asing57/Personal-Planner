import { Component, input, linkedSignal, output } from '@angular/core';

/** A box for one number, with its limits. It reports only numbers that fit, and says when one does not. */
@Component({
  selector: 'app-number',
  host: { class: 'block' },
  template: `
    <label class="grid gap-1.5 font-semibold">
      {{ label() }}
      <input
        class="field font-normal"
        inputmode="decimal"
        maxlength="16"
        [readOnly]="readOnly()"
        [value]="text()"
        [attr.aria-invalid]="wrong()"
        (input)="read($any($event.target).value)"
        (blur)="!wrong() && text.set(show(value()))"
      />
    </label>
    @if (wrong()) {
      <p class="mt-1 text-[0.9375rem] text-rani" role="alert">
        Write a {{ whole() ? 'whole ' : '' }}number from {{ show(min()) }} to {{ show(max()) }}.
      </p>
    }
  `,
})
export class NumberField {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly min = input(0);
  readonly max = input.required<number>();
  readonly whole = input(false);
  /** Without commas, for a year. */
  readonly plain = input(false);
  readonly readOnly = input(false);
  readonly changed = output<number>();
  protected readonly show = (value: number): string =>
    value.toLocaleString('en-IN', { maximumFractionDigits: 2, useGrouping: !this.plain() });
  protected readonly text = linkedSignal(() => this.show(this.value()));
  protected readonly wrong = linkedSignal({ source: this.value, computation: () => false });

  protected read(text: string): void {
    const clean = text.replace(/[₹,%\s]/g, '');
    const value = Number(clean);
    const ok =
      (this.whole() ? /^\d+$/ : /^\d+(\.\d{1,2})?$/).test(clean) &&
      value >= this.min() &&
      value <= this.max();
    // Keeps what is being typed, such as "7." on the way to 7.5.
    if (ok) this.changed.emit(value);
    queueMicrotask(() => {
      this.text.set(text);
      this.wrong.set(!ok);
    });
  }
}
