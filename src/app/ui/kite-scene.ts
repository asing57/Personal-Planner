import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';

const CLIMB_MS = 900;

/** The kite over the rooftops. It starts each day already flying, and climbs as things get done. */
@Component({
  selector: 'app-kite-scene',
  host: { class: 'block' },
  template: `
    <svg
      viewBox="0 0 420 170"
      class="block w-full overflow-visible"
      role="img"
      [attr.aria-label]="label()"
    >
      <!-- Far roofs -->
      <g fill="var(--roof-far)">
        <path
          d="M-2000 170V146H24V132H70V146H128V124H176V138H222V146H262V130H300V142H352V126H392V146H2400V170Z"
        />
        <rect x="140" y="112" width="20" height="12" rx="2" />
        <path
          d="M274 130V108M268 112H280M270 117H278"
          stroke="var(--roof-far)"
          stroke-width="1.6"
        />
      </g>
      <!-- Near roofs: parapets, a water tank, a dish, a washing line -->
      <g fill="var(--roof-near)">
        <path
          d="M-2000 170V160H40V140H46V143H118V140H124V160H168V150H250V160H286V147H292V150H400V147H406V160H2400V170Z"
        />
        <path
          d="M190 150V146H222V150ZM192 146V131Q192 128 195 128H198V125H214V128H217Q220 128 220 131V146Z"
        />
        <path d="M262 160V149" stroke="var(--roof-near)" stroke-width="2" />
        <path d="M253 141Q256 153 269 150Z" />
        <path d="M306 150V130M386 150V130" stroke="var(--roof-near)" stroke-width="2" />
      </g>
      <path d="M306 132Q346 138 386 132" fill="none" stroke="var(--roof-near)" />
      <path
        d="M318 133.500h12v11h-12ZM336 135h16v8h-16ZM360 134.500h10v12h-10Z"
        fill="var(--roof-cloth)"
      />
      <!-- The person flying it -->
      <g stroke="var(--roof-near)" stroke-width="3.600" stroke-linecap="round" fill="none">
        <path d="M82 143L85 131V119M88 143L85 131M85 121L97 114M85 122L95 119" />
        <circle cx="85" cy="112.500" r="2.700" fill="var(--roof-near)" />
      </g>
      <!-- String and kite -->
      <path [attr.d]="string()" fill="none" stroke="var(--kite-string)" stroke-width="1.100" />
      <g data-testid="kite" [attr.transform]="kite()">
        <path d="M0 -30L27 0L0 30Z" fill="var(--kite-right)" />
        <path d="M0 -30L-27 0L0 30Z" fill="var(--kite-left)" />
        <path d="M0 24L10 39H-10Z" fill="var(--kite-tail)" />
        <path
          d="M0 -30V30M-27 0Q0 -24 27 0"
          fill="none"
          stroke="var(--roof-near)"
          stroke-width="1.300"
        />
      </g>
    </svg>
  `,
})
export class KiteScene {
  readonly done = input.required<number>();
  readonly total = input.required<number>();

  protected readonly label = computed(
    () => `A paper kite flying over rooftops. ${this.done()} of ${this.total()} things done today.`,
  );
  private readonly target = computed(() => (this.total() ? this.done() / this.total() : 0));
  private readonly height = signal(0);
  private readonly x = computed(() => 262 + 66 * this.height());
  private readonly y = computed(() => 80 - 44 * this.height());

  protected readonly kite = computed(
    () => `translate(${this.x()} ${this.y()}) rotate(${20 - 8 * this.height()})`,
  );
  protected readonly string = computed(
    () =>
      `M97 114Q${(97 + this.x()) / 2 + 14} ${(114 + this.y()) / 2 + 20} ${this.x()} ${this.y()}`,
  );

  constructor() {
    let frame = 0;
    let first = true;
    effect(() => {
      const to = this.target();
      const from = untracked(this.height);
      cancelAnimationFrame(frame);
      if (first || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        first = false;
        this.height.set(to);
        return;
      }
      const began = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - began) / CLIMB_MS));
        this.height.set(from + (to - from) * (1 - (1 - t) ** 3));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(frame));
  }
}
