import { describe, expect, it } from 'vitest';
import { aisleFor } from '../life/shopping';
import { SLOTS } from '../life/day-plan';
import { anyFood, DIETS, fillPlaces, findIdeas, FoodIdea, INSIDE, Inside, pickIdea, suits } from './food'; // prettier-ignore
import { IDEAS } from './ideas';

/** Words in what to buy that must carry a label. */
const MUST: [Inside, RegExp][] = [
  ['Milk', /(?<!coconut )milk|curd|paneer|cheese|ghee|(?<!(peanut|almond) )butter/],
  ['Egg', /\beggs?\b/],
  ['Fish', /\bfish\b/],
  ['Meat', /chicken|mutton/],
  ['Peanuts', /peanut/],
  ['Nuts', /almond|cashew|walnut|pistachio|pecan|hazelnut/],
  ['Gluten', /atta|bread|\bpav\b|rava|dalia|couscous|wrap|oats|soy sauce/],
  ['Soy', /soy|tofu/],
  ['Sesame', /sesame|tahini|hummus/],
  ['Seeds', /(chia|flax|pumpkin|sunflower|hemp|melon|sabja) seeds/],
  ['Onion', /onion|garlic|hummus|stock/],
];
const slip = (idea: FoodIdea) => {
  const text = idea.buy.join(', ').toLowerCase();
  return MUST.filter(([label, words]) => words.test(text) !== idea.inside.includes(label)).map(
    ([label]) => `${idea.name}: ${label}`,
  );
};

describe('the food ideas', () => {
  it('carry exactly the labels that their ingredients need', () => {
    expect(IDEAS.flatMap(slip)).toEqual([]);
  });
  it('name in the steps nothing that is missing from the labels', () => {
    const milky = IDEAS.filter(
      ({ how, inside }) => /\b(curd|paneer|ghee|milk)\b/i.test(how) && !inside.includes('Milk'),
    );
    const onion = IDEAS.filter(
      ({ how, inside }) => /onion|garlic/i.test(how) && !inside.includes('Onion'),
    );
    const roti = IDEAS.filter(
      ({ how, inside }) => /\b(roti|bread|toast|pav)\b/i.test(how) && !inside.includes('Gluten'),
    );
    expect([milky, onion, roti].flat().map(({ name }) => name)).toEqual([]);
  });
  it('fit the menu and the shopping list', () => {
    expect(new Set(IDEAS.map(({ name }) => name.toLowerCase())).size).toBe(IDEAS.length);
    for (const idea of IDEAS) {
      expect(idea.name.length).toBeLessThanOrEqual(80);
      expect(idea.slots.length).toBeGreaterThan(0);
      expect(idea.inside.every((item) => INSIDE.includes(item))).toBe(true);
    }
    const lost = new Set(IDEAS.flatMap(({ buy }) => buy).filter((x) => aisleFor(x) === 'Other'));
    expect([...lost].sort()).toEqual(['Chicken', 'Fish']);
  });
  it('leave out what a person does not eat', () => {
    const vegan = IDEAS.filter((idea) => suits(idea, { diet: 'Vegan', avoid: ['Peanuts'] }));
    for (const { inside } of vegan)
      for (const item of ['Milk', 'Egg', 'Fish', 'Meat', 'Peanuts'] as const)
        expect(inside).not.toContain(item);
    const eggs = { diet: 'Vegetarian with eggs', avoid: [] } as const;
    const names = IDEAS.filter((idea) => suits(idea, { ...eggs, avoid: [] })).map((i) => i.name);
    expect(names).toContain('Egg curry and rice');
    expect(names).not.toContain('Chicken curry and rice');
  });
  it('offer something for every meal in every diet', () => {
    for (const diet of DIETS)
      for (const slot of SLOTS)
        expect(
          IDEAS.filter((i) => i.slots.includes(slot) && suits(i, { diet, avoid: [] })).length,
        ).toBeGreaterThan(7);
  });
  it('are found by meal, group and words', () => {
    const by = { slot: 'Dinner', group: 'Indian meals', words: 'RICE egg' } as const;
    expect(findIdeas(IDEAS, anyFood(), by).map(({ name }) => name)).toEqual(['Egg curry and rice']);
  });
});

describe('filling open places', () => {
  const week = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'];
  const places = week.flatMap((date) => SLOTS.map((slot) => ({ date, slot })));
  it('gives each place a fitting idea, never the same one twice', () => {
    const choices = { diet: 'Vegetarian', avoid: ['Gluten'] } as const;
    const filled = fillPlaces(IDEAS, { ...choices, avoid: ['Gluten'] }, places, ['Rajma rice']);
    expect(filled).toHaveLength(places.length);
    expect(new Set(filled.map(({ idea }) => idea.name)).size).toBe(places.length);
    for (const { idea, slot } of filled) {
      expect(idea.name).not.toBe('Rajma rice');
      expect(idea.slots).toContain(slot);
      expect(idea.inside).not.toContain('Gluten');
      if (slot === 'Lunch' || slot === 'Dinner') expect(idea.side).toBe(false);
    }
  });
  it('repeats an idea only when nothing else is left, and gives nothing when nothing fits', () => {
    const one = IDEAS.filter(({ name }) => name === 'Curd rice');
    expect(fillPlaces(one, anyFood(), [places[1], places[5]], [])).toHaveLength(2);
    expect(pickIdea(one, { diet: 'Vegan', avoid: [] }, 'Lunch', new Set())).toBeNull();
  });
});
