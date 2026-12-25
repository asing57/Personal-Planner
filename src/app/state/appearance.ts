import { computed, Injectable, signal } from '@angular/core';

export type Theme = 'device' | 'light' | 'dark';
export type SkyPhase = 'morning' | 'day' | 'evening' | 'night';
export const PALETTES = [
  { id: 'monsoon', name: 'Monsoon', about: 'Fresh green after rain' },
  { id: 'indigo', name: 'Indigo', about: 'Deep, calm blue' },
  { id: 'jacaranda', name: 'Jacaranda', about: 'Violet trees in March' },
  { id: 'lotus', name: 'Lotus', about: 'Soft pink on water green' },
  { id: 'marigold', name: 'Marigold', about: 'Warm gold and olive' },
  { id: 'graphite', name: 'Graphite', about: 'Quiet grey, colourful kites' },
] as const;
export type Palette = (typeof PALETTES)[number]['id'];

const THEME_KEY = 'payday-theme';
const PALETTE_KEY = 'planner-palette';
const SKY_KEY = 'planner-sky';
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

  private apply(): void {
    const root = document.documentElement;
    root.dataset['palette'] = this.palette();
    if (this.theme() === 'device') delete root.dataset['theme'];
    else root.dataset['theme'] = this.theme();
  }
}
