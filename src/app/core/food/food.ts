import { IsoDate } from '../dates/dates';
import { Slot, SLOTS } from '../life/day-plan';

/** What an idea has in it. A label is given when in doubt: too many labels are safer than too few. */
export const INSIDE = [
  'Milk', 'Egg', 'Fish', 'Meat', 'Peanuts', 'Nuts', 'Gluten', 'Soy', 'Sesame', 'Seeds', 'Onion',
] as const; // prettier-ignore
export type Inside = (typeof INSIDE)[number];
/** What a person can ask to leave out. Meat is covered by the diet. */
export const AVOID = INSIDE.filter((item) => item !== 'Meat');
export const INSIDE_NAMES: Record<Inside, string> = {
  Milk: 'Milk, curd, paneer',
  Egg: 'Egg',
  Fish: 'Fish',
  Meat: 'Meat',
  Peanuts: 'Peanuts',
  Nuts: 'Tree nuts',
  Gluten: 'Wheat and gluten',
  Soy: 'Soy',
  Sesame: 'Sesame',
  Seeds: 'Other seeds',
  Onion: 'Onion and garlic',
};

export const DIETS = ['Anything', 'Vegetarian with eggs', 'Vegetarian', 'Vegan'] as const;
export type Diet = (typeof DIETS)[number];
const NOT_IN: Record<Diet, readonly Inside[]> = {
  Anything: [],
  'Vegetarian with eggs': ['Fish', 'Meat'],
  Vegetarian: ['Fish', 'Meat', 'Egg'],
  Vegan: ['Fish', 'Meat', 'Egg', 'Milk'],
};

export interface FoodChoices {
  diet: Diet;
  avoid: Inside[];
}
export const anyFood = (): FoodChoices => ({ diet: 'Anything', avoid: [] });

export const GROUPS = [
  'Indian meals', 'Everyday meals', 'Oats and grains', 'Fresh fruit', 'Dry fruit', 'Seeds', 'Nuts',
] as const; // prettier-ignore
export type Group = (typeof GROUPS)[number];

export interface FoodIdea {
  name: string;
  group: Group;
  slots: Slot[];
  inside: Inside[];
  /** What to buy, ready for the shopping list. */
  buy: string[];
  how: string;
  /** Goes beside a meal. Never offered as a whole lunch or dinner. */
  side: boolean;
}

export const suits = (idea: FoodIdea, { diet, avoid }: FoodChoices): boolean =>
  !idea.inside.some((item) => NOT_IN[diet].includes(item) || avoid.includes(item));

export interface Looking {
  slot: Slot | null;
  group: Group | null;
  words: string;
}
export function findIdeas(all: readonly FoodIdea[], choices: FoodChoices, by: Looking): FoodIdea[] {
  const words = by.words.toLowerCase().split(/\s+/).filter(Boolean);
  return all.filter((idea) => {
    const text = `${idea.name} ${idea.buy.join(' ')}`.toLowerCase();
    return (
      suits(idea, choices) &&
      (!by.slot || idea.slots.includes(by.slot)) &&
      (!by.group || idea.group === by.group) &&
      words.every((word) => text.includes(word))
    );
  });
}

export interface Place {
  date: IsoDate;
  slot: Slot;
}
export interface Proposal extends Place {
  idea: FoodIdea;
}

/** One idea for one place, not used yet if possible. Mostly Indian meals. */
export function pickIdea(
  all: readonly FoodIdea[],
  choices: FoodChoices,
  slot: Slot,
  used: ReadonlySet<string>,
  random: () => number = Math.random,
): FoodIdea | null {
  const main = slot === 'Lunch' || slot === 'Dinner';
  const fits = all.filter(
    (idea) => idea.slots.includes(slot) && suits(idea, choices) && !(main && idea.side),
  );
  const fresh = fits.filter((idea) => !used.has(idea.name.toLowerCase()));
  const pool = fresh.length ? fresh : fits;
  const indian = pool.filter((idea) => idea.group === 'Indian meals');
  const from = indian.length && random() < 0.7 ? indian : pool;
  return from[Math.floor(random() * from.length)] ?? null;
}

/** Ideas for every open place. Nothing is saved: the person looks at them first. */
export function fillPlaces(
  all: readonly FoodIdea[],
  choices: FoodChoices,
  places: readonly Place[],
  onMenu: readonly string[],
  random: () => number = Math.random,
): Proposal[] {
  const used = new Set(onMenu.map((text) => text.toLowerCase()));
  return places.flatMap((place) => {
    const idea = pickIdea(all, choices, place.slot, used, random);
    if (!idea) return [];
    used.add(idea.name.toLowerCase());
    return [{ ...place, idea }];
  });
}

const LETTERS: Record<string, Slot> = { B: 'Breakfast', L: 'Lunch', S: 'Snack', D: 'Dinner' };
/** One line of the list: name, meals (B L S D), what is inside, what to buy, how to make it. */
export type Line = [string, string, string, string, string, 'side'?];
export const readLines = (group: Group, lines: Line[]): FoodIdea[] =>
  lines.map(([name, meals, inside, buy, how, side]) => ({
    name,
    group,
    slots: SLOTS.filter((slot) => [...meals].some((letter) => LETTERS[letter] === slot)),
    inside: inside.split(' ').filter(Boolean) as Inside[],
    buy: buy.split(', '),
    how,
    side: !!side,
  }));
