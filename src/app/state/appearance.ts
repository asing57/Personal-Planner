import { computed, Injectable, signal } from '@angular/core';

export type Theme = 'device' | 'light' | 'dark';
export type SkyPhase = 'morning' | 'day' | 'evening' | 'night';
export const PALETTES = [
  { id: 'monsoon', name: 'Monsoon', about: 'Ivory and soft green' },
  { id: 'indigo', name: 'Indigo', about: 'Quiet, dusty blue' },
  { id: 'jacaranda', name: 'Jacaranda', about: 'Pale violet' },
  { id: 'lotus', name: 'Lotus', about: 'Faded rose' },
  { id: 'marigold', name: 'Marigold', about: 'Warm gold and olive' },
  { id: 'graphite', name: 'Graphite', about: 'Plain grey' },
] as const;
export type Palette = (typeof PALETTES)[number]['id'];

const THEME_KEY = 'payday-theme';
const PALETTE_KEY = 'planner-palette';
const SKY_KEY = 'planner-sky';
const MENU_KEY = 'planner-menu';
const PRIVATE_KEY = 'planner-private';
const PHASES: readonly string[] = ['morning', 'day', 'evening', 'night'];

/** The time of day in India decides the sky, wherever the person is. */
export function skyPhase(now: Date): SkyPhase {
  return phaseAt(indiaHour(now));
}

function indiaHour(now: Date): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(now),
  );
}

function phaseAt(hour: number): SkyPhase {
  if (hour < 5 || hour >= 19) return 'night';
  if (hour < 9) return 'morning';
  return hour < 16 ? 'day' : 'evening';
}

/** How the app looks: colours, light or dark, and the sky. Kept on this device. */
@Injectable({ providedIn: 'root' })
export class Appearance {
  readonly theme = signal((localStorage.getItem(THEME_KEY) as Theme | null) ?? 'device');
  readonly palette = signal(
    PALETTES.find(({ id }) => id === localStorage.getItem(PALETTE_KEY))?.id ?? 'monsoon',
  );
  /** A sky that stays, or null to follow the clock. */
  readonly fixedSky = signal<SkyPhase | null>(
    (PHASES.find((phase) => phase === localStorage.getItem(SKY_KEY)) as SkyPhase) ?? null,
  );
  /** The laptop menu folded to icons. */
  readonly folded = signal(localStorage.getItem(MENU_KEY) === 'folded');
  /** Amounts are covered, for when someone is looking over a shoulder. */
  readonly private = signal(localStorage.getItem(PRIVATE_KEY) === 'yes');
  private readonly hour = signal(indiaHour(new Date()));
  readonly phase = computed(() => phaseAt(this.hour()));
  readonly greeting = computed(() => {
    const hour = this.hour();
    if (hour < 5 || hour >= 17) return 'Good evening';
    return hour < 12 ? 'Good morning' : 'Good afternoon';
  });
  readonly sky = computed(() => this.fixedSky() ?? this.phase());

  constructor() {
    this.apply();
    setInterval(() => this.hour.set(indiaHour(new Date())), 60_000);
  }

  setTheme(theme: Theme): void {
    this.theme.set(theme);
    localStorage.setItem(THEME_KEY, theme);
    this.apply();
  }

  setPalette(palette: Palette): void {
    this.palette.set(palette);
    localStorage.setItem(PALETTE_KEY, palette);
    this.apply();
  }

  setSky(sky: SkyPhase | null): void {
    this.fixedSky.set(sky);
    if (sky) localStorage.setItem(SKY_KEY, sky);
    else localStorage.removeItem(SKY_KEY);
  }

  foldMenu(folded: boolean): void {
    this.folded.set(folded);
    localStorage.setItem(MENU_KEY, folded ? 'folded' : 'open');
  }

  hideAmounts(hide: boolean): void {
    this.private.set(hide);
    if (hide) localStorage.setItem(PRIVATE_KEY, 'yes');
    else localStorage.removeItem(PRIVATE_KEY);
  }

  private apply(): void {
    const root = document.documentElement;
    root.dataset['palette'] = this.palette();
    if (this.theme() === 'device') delete root.dataset['theme'];
    else root.dataset['theme'] = this.theme();
  }
}
