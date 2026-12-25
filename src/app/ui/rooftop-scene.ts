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

const CLIMB_MS = 1100;
const GROUND = 420;
/** The hand that holds the string. */
const HAND = { x: 741, y: 283 };

interface Block {
  x: number;
  width: number;
  height: number;
}
interface Pane {
  x: number;
  y: number;
  lit: boolean;
}

/** [left edge, width, height] of each building, drawn by hand so the skyline never repeats. */
const FAR: [number, number, number][] = [
  [-40, 90, 96], [44, 60, 128], [98, 74, 88], [166, 48, 146], [208, 96, 104], [298, 54, 160],
  [346, 88, 112], [428, 62, 138], [484, 104, 96], [582, 50, 172], [626, 82, 122], [702, 70, 150],
  [766, 96, 108], [856, 56, 166], [906, 88, 124], [988, 60, 152], [1042, 92, 110], [1128, 90, 142],
]; // prettier-ignore
const MID: [number, number, number][] = [
  [-30, 120, 62], [96, 92, 92], [194, 128, 54], [328, 84, 104], [418, 118, 70], [542, 96, 88],
  [842, 104, 96], [952, 84, 66], [1042, 98, 108], [1146, 90, 78],
]; // prettier-ignore

const block = ([x, width, height]: [number, number, number]): Block => ({ x, width, height });

function windows(blocks: Block[]): Pane[] {
  return blocks.flatMap(({ x, width, height }, index) => {
    const panes: Pane[] = [];
    for (let column = 0; column < Math.floor((width - 18) / 18); column++)
      for (let row = 0; row < Math.floor((height - 20) / 20); row++)
        if ((column * 5 + row * 3 + index) % 4)
          panes.push({
            x: x + 12 + column * 18,
            y: GROUND - height + 14 + row * 20,
            lit: (column * 7 + row * 5 + index * 3) % 3 === 0,
          });
    return panes;
  });
}

const FAR_BLOCKS = FAR.map(block);
const MID_BLOCKS = MID.map(block);
const MID_WINDOWS = windows(MID_BLOCKS);
const STARS = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 313) % 1200,
  y: (i * 97) % 210,
  r: 0.7 + (i % 3) * 0.45,
}));
/** Other people's kites, far away. */
const SMALL_KITES = [
  { x: 806, y: 118, size: 9, turn: 14, left: 'var(--rani-paper)', right: 'var(--haldi)' },
  { x: 700, y: 158, size: 6, turn: -18, left: 'var(--tota-paper)', right: 'var(--safed)' },
  { x: 838, y: 60, size: 7, turn: 22, left: 'var(--firozi-paper)', right: 'var(--haldi)' },
  { x: 1136, y: 196, size: 8, turn: -10, left: 'var(--haldi)', right: 'var(--rani-paper)' },
  { x: 1168, y: 92, size: 5, turn: 30, left: 'var(--safed)', right: 'var(--tota-paper)' },
];

/**
 * A rooftop at kite-flying time. The sky follows the clock in India. The kite starts each day
 * already flying, and climbs as things get done. It never falls.
 */
@Component({
  selector: 'app-rooftop-scene',
  host: { class: 'block' },
  template: `
    <svg
      viewBox="0 0 1200 420"
      preserveAspectRatio="xMaxYMax slice"
      class="block h-full w-full overflow-visible"
      role="img"
      [attr.aria-label]="label()"
    >
      <defs>
        <linearGradient id="kite-shine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0.42" />
          <stop offset="0.5" stop-color="#fff" stop-opacity="0" />
          <stop offset="1" stop-color="#000" stop-opacity="0.16" />
        </linearGradient>
        <radialGradient id="sun-glow">
          <stop offset="0" style="stop-color: var(--sun)" stop-opacity="0.75" />
          <stop offset="1" style="stop-color: var(--sun)" stop-opacity="0" />
        </radialGradient>
      </defs>

      <g fill="var(--star)">
        @for (star of stars; track $index) {
          <circle [attr.cx]="star.x" [attr.cy]="star.y" [attr.r]="star.r" />
        }
      </g>
      <g class="sun">
        <circle r="150" fill="url(#sun-glow)" />
        <circle r="44" fill="var(--sun)" />
      </g>
      <path
        transform="translate(75 0)"
        d="M640 60A34 34 0 1 0 672 104A28 28 0 0 1 640 60Z"
        fill="var(--moon)"
      />
      <!-- Clouds cut from paper: flat below, one lighter sheet above another -->
      <g fill="var(--cloud)">
        <path
          d="M620 176h176c0-15-12-25-27-24c-5-19-24-29-43-23c-10-14-34-15-45 0c-18-4-33 8-33 24c-16-2-28 8-28 23Z"
        />
        <path
          d="M1004 176h150c0-13-10-21-23-20c-5-16-21-24-37-19c-10-11-29-11-38 2c-15-3-28 7-28 19c-13-1-24 7-24 18Z"
          opacity="0.8"
        />
      </g>

      @for (kite of smallKites; track $index) {
        <g
          [attr.transform]="
            'translate(' +
            kite.x +
            ' ' +
            kite.y +
            ') rotate(' +
            kite.turn +
            ') scale(' +
            kite.size / 10 +
            ')'
          "
        >
          <path d="M0 -11L-10 0L0 11Z" [style.fill]="kite.left" />
          <path d="M0 -11L10 0L0 11Z" [style.fill]="kite.right" />
          <path d="M0 9L4 16H-4Z" [style.fill]="kite.left" />
        </g>
      }

      <!-- The city, two layers deep -->
      <g fill="var(--city-far)">
        @for (b of far; track $index) {
          <rect
            [attr.x]="b.x"
            [attr.y]="420 - b.height"
            [attr.width]="b.width"
            [attr.height]="b.height"
          />
        }
        <path
          d="M322 260v-34M314 234h16M317 243h10M880 254v-40M870 222h20M874 232h12M190 274v-28M183 252h14"
          stroke="var(--city-far)"
          stroke-width="2.500"
        />
        <path d="M596 248v-14h22v14ZM720 270v-12h26v12ZM1006 268v-13h22v13ZM60 292v-12h20v12Z" />
      </g>
      <g fill="var(--city-mid)">
        @for (b of mid; track $index) {
          <rect
            [attr.x]="b.x"
            [attr.y]="420 - b.height"
            [attr.width]="b.width"
            [attr.height]="b.height"
          />
          <rect
            [attr.x]="b.x - 3"
            [attr.y]="418 - b.height"
            [attr.width]="b.width + 6"
            height="5"
          />
        }
        <path
          d="M344 316v-9h4v-17q0-4 4-4h26q4 0 4 4v17h4v9ZM1064 312v-9h4v-16q0-4 4-4h24q4 0 4 4v16h4v9ZM560 332v-14q0-4 4-4h22q4 0 4 4v14Z"
        />
        <path
          d="M130 328v-26M880 324v-30M873 300h14"
          stroke="var(--city-mid)"
          stroke-width="2.500"
        />
        <path d="M118 296q6 17 25 11Z" />
      </g>
      @for (pane of panes; track $index) {
        <rect
          [attr.x]="pane.x"
          [attr.y]="pane.y"
          width="8"
          height="10"
          rx="1"
          [style.fill]="pane.lit ? 'var(--window-lit)' : 'var(--window)'"
        />
      }

      <!-- Our terrace: wall with a pierced screen, water tank, washing line, plants -->
      <g fill="var(--roof)">
        <path d="M-10 420V384H640V346H1210V420Z" />
        <rect x="634" y="338" width="582" height="10" rx="2" />
        <rect x="-10" y="377" width="646" height="8" rx="2" />
        <path d="M1080 338v-12h6v-34q0-8 8-8h12v-6h22v6h12q8 0 8 8v34h6v12Z" />
        <path d="M846 338v-66M1040 338v-66" stroke="var(--roof)" stroke-width="4" />
        <path d="M664 338l4-20h20l4 20ZM1010 338l3-15h16l3 15Z" />
      </g>
      <g fill="var(--roof-light)">
        <path d="M1086 300h68v3h-68ZM1086 312h68v3h-68Z" />
        @for (x of screen; track x) {
          <path [attr.d]="'M' + x + ' 372l9 -10l9 10l-9 10Z'" />
        }
      </g>
      <g fill="var(--tota-paper)">
        <path
          d="M678 319q-17-7-15-25q13 5 15 18q1-19 12-26q6 17-8 33ZM1021 324q-13-5-12-19q10 3 12 13q1-13 10-18q4 12-6 24Z"
        />
      </g>
      <path
        d="M846 276Q943 298 1040 276"
        fill="none"
        stroke="var(--line-string)"
        stroke-width="1.500"
      />
      <g>
        <path d="M866 281l12 2l3 8l5-1v32h-26v-32l3 1Z" style="fill: var(--safed)" />
        <path d="M902 286h26v30h-26Z" style="fill: var(--firozi-paper)" />
        <path d="M902 306h26v4h-26Z" style="fill: var(--haldi)" />
        <path d="M946 287h40v24q-10 5-20 0t-20 0Z" style="fill: var(--rani-paper)" />
        <path d="M1002 283l22-3v36h-9l-2-20l-3 20h-8Z" style="fill: var(--haldi)" />
      </g>
      <g class="lamps">
        @for (x of lamps; track x) {
          <circle [attr.cx]="x" [attr.cy]="337 - 0" r="2.600" fill="var(--lamp)" />
        }
      </g>

      <!-- The person flying it, with the spool under one arm -->
      <g transform="translate(722 338)">
        <path
          d="M-5 -28L-8 0M4 -28L8 0"
          stroke="var(--trousers)"
          stroke-width="7"
          stroke-linecap="round"
        />
        <path
          d="M-10 -54q10-6 19 0l1 28h-21Z"
          style="fill: var(--shirt)"
          stroke="var(--shirt)"
          stroke-width="2"
          stroke-linejoin="round"
        />
        <path
          d="M6 -50L14 -44L19 -55"
          fill="none"
          stroke="var(--skin)"
          stroke-width="4.500"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M-7 -50L-13 -38L-3 -33"
          fill="none"
          stroke="var(--skin)"
          stroke-width="4.500"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M-10 -36L12 -30"
          stroke="var(--trousers)"
          stroke-width="2.500"
          stroke-linecap="round"
        />
        <path d="M-5 -39L6 -36L4 -28L-7 -31Z" style="fill: var(--rani-paper)" />
        <circle cx="1" cy="-65" r="7.500" fill="var(--skin)" />
        <path d="M-7 -64q-1-12 9-11q8 1 7 7q-7-2-9 1q-1 6-5 7Z" fill="var(--hair)" />
      </g>

      <!-- String and kite -->
      <path [attr.d]="string()" fill="none" stroke="var(--kite-string)" stroke-width="1.400" />
      <g data-testid="kite" [attr.transform]="kite()">
        <g class="sway">
          <path d="M0 -58L54 -6L0 52Z" style="fill: var(--kite-right)" />
          <path d="M0 -58L-54 -6L0 52Z" style="fill: var(--kite-left)" />
          <path d="M0 -58L20 -39L0 -19L-20 -39Z" style="fill: var(--kite-crown)" />
          <circle cy="10" r="12" style="fill: var(--kite-crown)" />
          <path d="M0 44L19 70H-19Z" style="fill: var(--kite-tail)" />
          <path d="M0 -58L54 -6L0 52L-54 -6Z" fill="url(#kite-shine)" />
          <path
            d="M0 -58V52M-54 -6Q0 -56 54 -6"
            fill="none"
            stroke="var(--bamboo)"
            stroke-width="2.200"
            stroke-linecap="round"
          />
        </g>
      </g>
    </svg>
  `,
  styles: `
    .sun {
      transform: translate(calc(var(--sun-x) + 70px), var(--sun-y));
    }
    .sway {
      transform-origin: 0 0;
      animation: sway 7s ease-in-out infinite alternate;
    }
    @keyframes sway {
      from {
        transform: rotate(-2.5deg);
      }
      to {
        transform: rotate(3deg);
      }
    }
  `,
})
export class RooftopScene {
  readonly done = input.required<number>();
  readonly total = input.required<number>();

  protected readonly far = FAR_BLOCKS;
  protected readonly mid = MID_BLOCKS;
  protected readonly panes = MID_WINDOWS;
  protected readonly stars = STARS;
  protected readonly smallKites = SMALL_KITES;
  protected readonly screen = Array.from({ length: 21 }, (_, i) => 648 + i * 27);
  protected readonly lamps = Array.from({ length: 12 }, (_, i) => 652 + i * 36);

  protected readonly label = computed(
    () => `A paper kite flying over rooftops. ${this.done()} of ${this.total()} things done today.`,
  );
  private readonly target = computed(() => (this.total() ? this.done() / this.total() : 0));
  private readonly height = signal(0);
  private readonly x = computed(() => 896 + 104 * this.height());
  private readonly y = computed(() => 196 - 112 * this.height());

  protected readonly kite = computed(
    () => `translate(${this.x()} ${this.y()}) rotate(${24 - 10 * this.height()})`,
  );
  protected readonly string = computed(
    () =>
      `M${HAND.x} ${HAND.y}Q${(HAND.x + this.x()) / 2 + 26} ${(HAND.y + this.y()) / 2 + 34} ${this.x()} ${this.y()}`,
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
