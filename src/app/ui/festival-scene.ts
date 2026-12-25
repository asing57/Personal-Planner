import { Component, computed, input } from '@angular/core';

export interface SceneKite {
  id: string;
  /** Hue of its paper, 0 to 360. */
  hue: number;
  up: boolean;
}

/** Where each kite flies: [x, y, size]. The first ones to go up get the best places. */
const SKY: [number, number, number][] = [
  [1250, 92, 1.15], [1109, 128, 1.02], [1411, 116, 1.08], [1179, 214, 0.95], [1327, 196, 1],
  [1497, 196, 0.98], [1557, 92, 0.9], [1172, 52, 0.74], [1339, 48, 0.76], [1481, 48, 0.74],
  [1085, 232, 0.8], [1253, 270, 0.8], [1409, 252, 0.82], [1562, 262, 0.8],
]; // prettier-ignore
const RANK = SKY.map(([x]) => SKY.filter(([other]) => other < x).length);
/** The top of the terrace wall, where strings are tied and unflown kites lean. */
const WALL = 404;

/** [left, foot, width, height, hue of the wall, roof] */
type House = [number, number, number, number, number, 'tiles' | 'flat'];
const HOUSES: House[] = [
  [664, 346, 58, 46, 85, 'tiles'], [728, 344, 46, 36, 50, 'tiles'],
  [914, 342, 46, 58, 95, 'flat'], [968, 344, 58, 40, 70, 'tiles'],
  [1430, 362, 60, 46, 80, 'tiles'], [1496, 356, 46, 56, 60, 'flat'],
]; // prettier-ignore

/** [x, foot, size, whether it is in bloom] */
const TREES: [number, number, number, boolean][] = [
  [246, 354, 1, false], [270, 356, 0.75, false], [628, 354, 1.25, false], [648, 356, 0.85, true],
  [798, 350, 1.1, false], [1048, 352, 1.2, false], [1072, 354, 0.85, true], [1246, 368, 0.95, false],
  [1398, 372, 1.15, false], [1566, 362, 1.2, false], [1590, 364, 0.8, true],
]; // prettier-ignore

const STARS = Array.from({ length: 64 }, (_, i) => ({
  x: (i * 389) % 1600,
  y: (i * 83) % 230,
  r: 0.8 + (i % 4) * 0.4,
}));

let nextId = 0;

/**
 * A hill town at kite-festival time. Every finished thing sends its own kite up, so a good day
 * fills the sky. Nothing ever falls, and an unfinished day is simply a quieter sky.
 */
@Component({
  selector: 'app-festival-scene',
  host: { class: 'block' },
  template: `
    <svg
      viewBox="0 0 1600 480"
      preserveAspectRatio="xMaxYMax slice"
      class="block h-full w-full overflow-visible"
      role="img"
      [attr.aria-label]="label()"
    >
      <defs>
        <radialGradient [id]="uid + 'glow'">
          <stop offset="0" style="stop-color: var(--sun)" stop-opacity="0.95" />
          <stop offset="0.3" style="stop-color: var(--sun)" stop-opacity="0.3" />
          <stop offset="1" style="stop-color: var(--sun)" stop-opacity="0" />
        </radialGradient>
        <radialGradient [id]="uid + 'moon'">
          <stop offset="0" style="stop-color: var(--moon)" stop-opacity="0.3" />
          <stop offset="1" style="stop-color: var(--moon)" stop-opacity="0" />
        </radialGradient>
        <linearGradient [id]="uid + 'cloud'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.25" style="stop-color: var(--cloud)" />
          <stop offset="1" style="stop-color: var(--cloud-low)" />
        </linearGradient>
        <linearGradient [id]="uid + 'h1'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="far-top" />
          <stop offset="1" class="far-low" />
        </linearGradient>
        <linearGradient [id]="uid + 'h2'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="middle-top" />
          <stop offset="1" class="far-low" />
        </linearGradient>
        <linearGradient [id]="uid + 'h3'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="near-top" />
          <stop offset="1" class="near-low" />
        </linearGradient>
        <linearGradient [id]="uid + 'h4'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="front-top" />
          <stop offset="1" class="front-low" />
        </linearGradient>
        <linearGradient [id]="uid + 'wall'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="wall-top" />
          <stop offset="1" class="wall-low" />
        </linearGradient>
        <linearGradient [id]="uid + 'shine'" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0.5" />
          <stop offset="0.55" stop-color="#fff" stop-opacity="0" />
          <stop offset="1" stop-color="#000" stop-opacity="0.14" />
        </linearGradient>
      </defs>

      <g fill="var(--star)">
        @for (star of stars; track $index) {
          <circle
            class="star"
            [attr.cx]="star.x"
            [attr.cy]="star.y"
            [attr.r]="star.r"
            [style.animation-delay.s]="-($index % 7)"
          />
        }
      </g>
      <g class="sun">
        <circle r="190" [attr.fill]="url('glow')" />
        <circle r="32" fill="var(--sun)" />
      </g>
      <circle cx="1110" cy="74" r="120" [attr.fill]="url('moon')" />
      <path d="M1096 40a36 36 0 1 0 44 46a30 30 0 0 1-44-46Z" fill="var(--moon)" />

      <!-- Clouds with a lit top and a shaded floor -->
      <g class="cloud" opacity="0.85">
        <path
          [attr.fill]="url('cloud')"
          d="M1236 150c-13 0-21-8-20-17s10-16 21-14c3-16 18-25 34-22c8-13 27-17 40-8c9 6 13 14 13 23c14-3 26 5 28 17c10 0 17 5 17 12s-8 9-18 9Z"
        />
      </g>
      <!-- Birds, far off -->
      <g
        class="cloud birds"
        fill="none"
        stroke="var(--string)"
        stroke-width="2"
        stroke-linecap="round"
      >
        <path
          transform="translate(210 -20)"
          d="M690 232q8-8 13 0q6-8 14-1M724 216q6-6 10 0q5-6 11-1M744 238q5-5 8 0q4-5 9-1"
        />
      </g>

      <!-- Hills, each closer one deeper in colour -->
      <path
        [attr.fill]="url('h1')"
        d="M0 284C120 232 218 226 330 250S520 206 660 218S880 262 1010 232S1236 196 1360 226S1530 250 1600 226V480H0Z"
      />
      <path
        [attr.fill]="url('h2')"
        d="M0 322C140 276 280 286 420 304S640 268 800 270S1040 312 1190 294S1440 256 1600 292V480H0Z"
      />
      <path
        [attr.fill]="url('h3')"
        d="M0 350C140 326 300 350 460 352S720 328 900 334S1140 362 1290 366S1500 340 1600 356V480H0Z"
      />

      @for (tree of trees; track $index) {
        <g [attr.transform]="'translate(' + tree[0] + ' ' + tree[1] + ') scale(' + tree[2] + ')'">
          <path class="trunk" d="M0 4V-20" stroke-width="4" stroke-linecap="round" />
          <g [class]="tree[3] ? 'bloom' : 'leaf'">
            <circle cx="0" cy="-34" r="17" />
            <circle cx="-13" cy="-24" r="12" />
            <circle cx="13" cy="-25" r="13" />
          </g>
          <g [class]="tree[3] ? 'bloom-lit' : 'leaf-lit'">
            <circle cx="-5" cy="-39" r="8" />
            <circle cx="9" cy="-31" r="5.500" />
          </g>
        </g>
      }
      @for (house of houses; track $index) {
        <g
          [attr.transform]="'translate(' + house[0] + ' ' + house[1] + ')'"
          [style.--hue]="house[4]"
        >
          <path class="house" [attr.d]="'M0 6V' + -house[3] + 'H' + house[2] + 'V6Z'" />
          <path
            class="house-shade"
            [attr.d]="'M' + house[2] * 0.7 + ' 6V' + -house[3] + 'H' + house[2] + 'V6Z'"
          />
          @if (house[5] === 'tiles') {
            <path
              class="roof"
              [attr.d]="
                'M-6 ' +
                -house[3] +
                'L9 ' +
                (-house[3] - 17) +
                'H' +
                (house[2] - 9) +
                'L' +
                (house[2] + 6) +
                ' ' +
                -house[3] +
                'Z'
              "
            />
          } @else {
            <path
              class="roof"
              [attr.d]="'M-3 ' + (-house[3] - 5) + 'H' + (house[2] + 3) + 'v6H-3Z'"
            />
            <path class="tank" [attr.d]="'M8 ' + (-house[3] - 5) + 'v-10q7 -4 14 0v10Z'" />
          }
          @for (pane of panes(house); track $index) {
            <rect class="pane" [attr.x]="pane.x" [attr.y]="pane.y" width="7" height="10" rx="3" />
          }
        </g>
      }

      <path
        [attr.fill]="url('h4')"
        d="M0 398C220 362 430 384 640 380S980 352 1180 372S1460 396 1600 378V480H0Z"
      />
      <!-- The strings, then our terrace wall in front of them -->
      @for (kite of placed(); track kite.id) {
        <g class="string" [class.up]="kite.up" [style.transform]="kite.string">
          <path
            d="M0 0C0.300 0.120 0.780 0.520 1 1"
            fill="none"
            stroke="var(--string)"
            stroke-width="1.500"
            vector-effect="non-scaling-stroke"
          />
        </g>
      }
      <path [attr.fill]="url('wall')" d="M-10 410H1610V490H-10Z" />
      <rect class="cap" x="-10" y="403" width="1620" height="10" rx="3" />
      <!-- Lamps on a wire, lit after sunset -->
      <g fill="var(--lamp)">
        @for (x of lamps; track x) {
          <circle [attr.cx]="x" cy="420" r="8" opacity="0.28" />
          <circle [attr.cx]="x" cy="420" r="3" />
        }
      </g>

      <!-- A cat that lives here -->
      <g class="cat" transform="translate(724 403)">
        <path
          d="M2 1C-8 -2 -8 -22 4 -28C6 -34 8 -38 10 -42L15 -37H21L26 -42C30 -34 28 -27 24 -24C32 -18 34 -6 30 1Z"
        />
        <path
          d="M28 -1C40 2 46 -4 44 -12"
          fill="none"
          stroke-width="4.500"
          stroke-linecap="round"
        />
      </g>
      <!-- A potted plant -->
      <g transform="translate(866 403)">
        <path
          class="leaf"
          d="M-4 -20C-24 -26 -26 -44 -22 -52C-12 -46 -4 -36 -2 -24C-6 -46 0 -60 8 -66C14 -52 12 -36 4 -22C10 -36 20 -42 28 -42C28 -30 18 -20 6 -18Z"
        />
        <path class="pot" d="M-15 -20H17L12 1H-10Z" />
      </g>
      <!-- The kites -->
      @for (kite of placed(); track kite.id) {
        <g
          class="kite hued"
          [class.up]="kite.up"
          [attr.data-kite]="kite.up ? 'up' : 'waiting'"
          [style.--hue]="kite.hue"
          [style.transform]="kite.transform"
        >
          <g class="sway" [style.animation-delay.s]="kite.delay">
            <path
              class="tail"
              d="M0 38C-9 48 9 54 0 64S-8 80 -1 88"
              fill="none"
              stroke-width="3"
              stroke-linecap="round"
            />
            <path class="paper" d="M0 -40L31 -5L0 38L-31 -5Z" />
            <path class="paper-light" d="M0 -40L31 -5L0 38Z" />
            <path class="dot" d="M0 -26L13 -11L0 4L-13 -11Z" />
            <path [attr.fill]="url('shine')" d="M0 -40L31 -5L0 38L-31 -5Z" />
            <path
              d="M0 -40V38M-31 -5Q0 -31 31 -5"
              fill="none"
              stroke="#5a3b1c"
              stroke-opacity="0.55"
              stroke-width="1.600"
              stroke-linecap="round"
            />
          </g>
        </g>
      }
    </svg>
  `,
  styles: `
    /* Land colours: the theme's hue, with the light of the sky mixed in. Farther is hazier. */
    :host {
      --deep-tree: color-mix(
        in oklab,
        oklch(0.52 calc(var(--land-c) * 1.15) var(--land-h)),
        var(--light) calc(18% * var(--haze))
      );
    }
    .far-top {
      stop-color: color-mix(
        in oklab,
        oklch(0.76 calc(var(--land-c) * 0.7) var(--land-h)),
        var(--light) min(100%, 46% * var(--haze))
      );
    }
    .far-low {
      stop-color: color-mix(
        in oklab,
        oklch(0.88 calc(var(--land-c) * 0.6) var(--land-h)),
        var(--light) min(92%, 50% * var(--haze))
      );
    }
    .middle-top {
      stop-color: color-mix(
        in oklab,
        oklch(0.71 var(--land-c) var(--land-h)),
        var(--light) min(100%, 30% * var(--haze))
      );
    }
    .near-top {
      stop-color: color-mix(
        in oklab,
        oklch(0.7 calc(var(--land-c) * 1.2) calc(var(--land-h) - 12)),
        var(--light) calc(18% * var(--haze))
      );
    }
    .near-low {
      stop-color: color-mix(
        in oklab,
        oklch(0.8 calc(var(--land-c) * 1.1) calc(var(--land-h) - 20)),
        var(--light) calc(24% * var(--haze))
      );
    }
    .front-top {
      stop-color: color-mix(
        in oklab,
        oklch(0.62 calc(var(--land-c) * 1.3) calc(var(--land-h) - 8)),
        var(--light) calc(12% * var(--haze))
      );
    }
    .front-low {
      stop-color: color-mix(
        in oklab,
        oklch(0.5 calc(var(--land-c) * 1.2) var(--land-h)),
        var(--light) calc(12% * var(--haze))
      );
    }
    .wall-top {
      stop-color: color-mix(
        in oklab,
        oklch(0.945 0.016 85),
        var(--light) calc(16% * var(--haze) * var(--haze))
      );
    }
    .wall-low {
      stop-color: color-mix(
        in oklab,
        oklch(0.9 0.022 78),
        var(--light) calc(17% * var(--haze) * var(--haze))
      );
    }
    .cap {
      fill: color-mix(
        in oklab,
        oklch(0.99 0.012 85),
        var(--light) calc(14% * var(--haze) * var(--haze))
      );
    }
    .leaf {
      fill: var(--deep-tree);
    }
    .leaf-lit {
      fill: color-mix(in oklab, var(--deep-tree), oklch(0.86 0.09 calc(var(--land-h) - 25)) 34%);
    }
    .bloom {
      fill: color-mix(
        in oklab,
        oklch(0.72 var(--bloom-c) var(--bloom-h)),
        var(--light) calc(20% * var(--haze))
      );
    }
    .bloom-lit {
      fill: color-mix(
        in oklab,
        oklch(0.82 calc(var(--bloom-c) * 0.8) var(--bloom-h)),
        var(--light) calc(14% * var(--haze))
      );
    }
    .trunk {
      stroke: color-mix(in oklab, oklch(0.45 0.04 55), var(--light) calc(16% * var(--haze)));
    }
    .house {
      fill: color-mix(in oklab, oklch(0.94 0.022 var(--hue)), var(--light) calc(24% * var(--haze)));
    }
    .house-shade {
      fill: oklch(0.4 0.06 270 / 0.1);
    }
    .roof {
      fill: color-mix(in oklab, oklch(0.68 0.065 40), var(--light) calc(22% * var(--haze)));
    }
    .tank {
      fill: color-mix(in oklab, oklch(0.4 0.03 250), var(--light) calc(20% * var(--haze)));
    }
    .pane {
      fill: var(--window);
    }
    .pot {
      fill: color-mix(in oklab, oklch(0.64 0.07 40), var(--light) calc(18% * var(--haze)));
    }
    .cat {
      fill: color-mix(in oklab, oklch(0.36 0.03 50), var(--light) calc(10% * var(--haze)));
    }
    .cat path:last-child {
      stroke: color-mix(in oklab, oklch(0.36 0.03 50), var(--light) calc(10% * var(--haze)));
    }
    .paper {
      fill: var(--paper);
    }
    .paper-light {
      fill: var(--paper-light);
    }
    .dot {
      fill: var(--safed);
      opacity: 0.9;
    }
    .tail {
      stroke: var(--paper);
    }

    .sun {
      transform: translate(var(--sun-x), var(--sun-y));
      transition: transform 1.4s;
    }
    /* The string is drawn in a square one unit wide and stretched, so it stays tied to its kite. */
    .kite,
    .string {
      transition: transform 1.5s cubic-bezier(0.25, 0.9, 0.3, 1);
    }
    .string {
      opacity: 0;
    }
    .string.up {
      opacity: 1;
    }
    /* A kite sways when it goes up, then rests. Endless motion would use up a phone's battery. */
    .up .sway {
      animation: sway 6s ease-in-out 3;
    }
    @keyframes sway {
      30% {
        transform: rotate(-5deg);
      }
      70% {
        transform: rotate(6deg);
      }
    }
  `,
})
export class FestivalScene {
  readonly kites = input.required<readonly SceneKite[]>();

  protected readonly uid = `scene${nextId++}-`;
  protected readonly houses = HOUSES;
  protected readonly trees = TREES;
  protected readonly stars = STARS;
  protected readonly lamps = Array.from({ length: 17 }, (_, i) => 46 + i * 96);
  protected readonly url = (name: string): string => `url(#${this.uid}${name})`;

  protected readonly label = computed(() => {
    const flying = this.kites().filter(({ up }) => up).length;
    return `Kites over a hill town. ${flying} of ${this.kites().length} are flying, one for each thing done today.`;
  });

  protected readonly placed = computed(() =>
    this.kites()
      .slice(0, SKY.length)
      .map(({ id, hue, up }, index) => {
        const [x, y, size] = SKY[index];
        const foot = 1040 + RANK[index] * 39;
        // The string is tied to the middle of the kite, a little below its centre.
        const [toX, toY] = up ? [x, y] : [foot + 6, WALL - 20];
        return {
          id,
          hue,
          up,
          delay: -index * 0.9,
          transform: up
            ? `translate(${x}px, ${y}px) rotate(14deg) scale(${size})`
            : `translate(${foot}px, ${WALL - 22}px) rotate(${index % 2 ? -13 : 11}deg) scale(0.56)`,
          string: `translate(${foot}px, ${WALL}px) scale(${toX - foot}, ${toY - WALL})`,
        };
      }),
  );

  protected panes([, , width, height, hue]: House): { x: number; y: number }[] {
    const columns = Math.floor((width - 10) / 16);
    const rows = Math.floor((height - 14) / 17);
    const gap = (width - columns * 7) / (columns + 1);
    return Array.from({ length: columns * rows }, (_, i) => ({
      x: gap + (i % columns) * (7 + gap),
      y: -height + 9 + Math.floor(i / columns) * 17,
    })).filter((_, i) => (i * 7 + hue) % 5 !== 0);
  }
}
