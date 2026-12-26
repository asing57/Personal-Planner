import { addDays, IsoDate, startOfWeek } from '../../core/dates/dates';
import { Holding } from '../../core/money/holdings';
import { rupees } from '../../core/money/money';
import { LifeData, Meal, MEAL_SLOTS } from '../life';

const WEEK_OF_MEALS = [
  ['Poha with peanuts', 'Rajma rice', 'Banana', 'Dal, roti and beans'],
  ['Idli and sambar', 'Lemon rice', 'Roasted chana', 'Paneer bhurji and roti'],
  ['Oats with apple', 'Chole and rice', 'Buttermilk', 'Vegetable pulao'],
  ['Besan chilla', 'Curd rice', 'Guava', 'Egg curry and rice'],
  ['Masala dosa', 'Leftover egg curry', 'Tea and biscuits', 'Khichdi and papad'],
  ['Aloo paratha', 'Out with friends', '', 'Tomato soup and toast'],
  ['Upma', 'Biryani at home', 'Fruit bowl', ''],
];
const SLEEP = [425, 390, 455, 470, 405, 435, 450];
const STEPS = [7420, 5210, 8930, 6640, 9120, 4380, 5140];
const WATER = [7, 6, 8, 8, 5, 7, 5];

const own = (
  id: string,
  type: Holding['type'],
  name: string,
  provider: string,
  value: number,
  invested: number | null,
  asOf: IsoDate,
  more: Partial<Holding> = {},
): Holding => ({
  id, type, name, provider, value: rupees(value), asOf,
  invested: invested === null ? null : rupees(invested),
  ending: '', rate: null, start: null, matures: null, units: null, price: null, notes: '',
  goalId: null, bucket: null, closed: false, ...more,
}); // prettier-ignore

/** Made-up daily life, placed around today's date. */
export function lifeSample(today: IsoDate): LifeData {
  const monday = startOfWeek(today);
  const day = (days: number) => addDays(today, days);
  const monthDay = (days: number) => day(days).slice(5);
  const week = (key: string, values: number[]) =>
    values.map((value, index) => ({ key, value, date: day(index - 6) }));
  return {
    amounts: [
      ...week('sleep', SLEEP),
      ...week('steps', STEPS),
      ...week('water', WATER),
      { key: 'read', date: today, value: 10 },
      { key: 'calm', date: today, value: 10 },
    ],
    workouts: [
      { id: 'w1', title: 'Legs and core', date: day(-1), minutes: 50 },
      { id: 'w2', title: 'Badminton with Rohan', date: day(-3), minutes: 60 },
      { id: 'w3', title: 'Upper body', date: day(-4), minutes: 45 },
    ],
    meals: WEEK_OF_MEALS.flatMap((texts, index) =>
      texts.flatMap((text, slot): Meal[] =>
        text ? [{ date: addDays(monday, index), slot: MEAL_SLOTS[slot], text }] : [],
      ),
    ),
    shopping: [
      { id: 's1', title: 'Spinach, 2 bunches', aisle: 'Vegetables and fruit', done: false },
      { id: 's2', title: 'Tomatoes, 1 kg', aisle: 'Vegetables and fruit', done: true },
      { id: 's3', title: 'Bananas', aisle: 'Vegetables and fruit', done: false },
      { id: 's4', title: 'Curd', aisle: 'Dairy', done: false },
      { id: 's5', title: 'Paneer, 200 g', aisle: 'Dairy', done: true },
      { id: 's6', title: 'Toor dal, 1 kg', aisle: 'Kitchen', done: false },
      { id: 's7', title: 'Dishwash liquid', aisle: 'Household', done: false },
    ],
    chores: [
      { id: 'c1', title: 'Water the plants', every: 2, last: day(-2) },
      { id: 'c2', title: 'Change the bedsheets', every: 7, last: day(-8) },
      { id: 'c3', title: 'Clean the fridge', every: 14, last: day(-9) },
      { id: 'c4', title: 'Laundry', every: 3, last: day(-3) },
      { id: 'c5', title: 'Pay the maid', every: 30, last: day(-24) },
      { id: 'c6', title: 'Descale the kettle', every: 90, last: day(-40) },
    ],
    renewals: [
      { id: 'r1', title: 'Bike insurance', date: day(6) },
      { id: 'r2', title: 'Water filter service', date: day(24) },
      { id: 'r3', title: 'Rent agreement', date: day(97) },
      { id: 'r4', title: 'Passport', date: day(410) },
    ],
    people: [
      { id: 'p1', name: 'Amma', relation: 'Mother', birthday: monthDay(47), every: 2, last: day(-1) },
      { id: 'p2', name: 'Priya', relation: 'College friend', birthday: monthDay(4), every: 14, last: day(-2) },
      { id: 'p3', name: 'Rohan', relation: 'Brother', birthday: monthDay(131), every: 7, last: day(-9) },
      { id: 'p4', name: 'Neha', relation: 'Cousin', birthday: monthDay(19), every: 30, last: day(-34) },
      { id: 'p5', name: 'Farhan', relation: 'Colleague', birthday: monthDay(212), every: 0, last: null },
    ], // prettier-ignore
    notes: [
      { id: 'n1', title: 'Goa, things to carry', text: 'Sunscreen\nPower bank\nTrain tickets printed\nMedicines for Ravi\nA book, finally', hue: 195, pinned: true },
      { id: 'n2', title: 'Flat in Baner', text: 'Ask about water supply in summer, parking for the bike, and who pays society maintenance.', hue: 82, pinned: true },
      { id: 'n3', title: 'Gift ideas for Priya', text: 'Hand-painted mug, or the cookbook she photographed in the shop.', hue: 8, pinned: false },
      { id: 'n4', title: 'From the SQL course', text: 'A window function keeps every row. GROUP BY folds them into one.', hue: 262, pinned: false },
      { id: 'n5', title: 'Amma’s sambar', text: 'Roast the coriander and chana dal first. Tamarind the size of a lemon. Jaggery at the very end.', hue: 38, pinned: false },
      { id: 'n6', title: 'Good things people said', text: '“You explain things calmly.” Meera, after the budget call.', hue: 158, pinned: false },
    ], // prettier-ignore
    shelf: [
      { id: 'b1', title: 'The Long Way Home', by: 'Novel, from Neha', kind: 'Book', place: 'Now', at: 142, total: 310, hue: 232 },
      { id: 'b2', title: 'SQL for analysts', by: 'Online course', kind: 'Course', place: 'Now', at: 9, total: 24, hue: 262 },
      { id: 'b3', title: 'Kitchens of the Coast', by: 'Travel series', kind: 'Show', place: 'Now', at: 3, total: 8, hue: 195 },
      { id: 'b4', title: 'Small Habits, Slowly', by: 'Essays', kind: 'Book', place: 'Next', at: 0, total: 220, hue: 158 },
      { id: 'b5', title: 'Monsoon Letters', by: 'Film', kind: 'Film', place: 'Next', at: 0, total: 1, hue: 38 },
      { id: 'b6', title: 'A Year of Birds', by: 'Nature writing', kind: 'Book', place: 'Next', at: 0, total: 264, hue: 82 },
      { id: 'b7', title: 'Learning to Cook at Thirty', by: 'Memoir', kind: 'Book', place: 'Finished', at: 198, total: 198, hue: 8 },
      { id: 'b8', title: 'City of Terraces', by: 'Documentary', kind: 'Film', place: 'Finished', at: 1, total: 1, hue: 300 },
    ], // prettier-ignore
    holdings: [
      own('own1', 'Fixed deposit', 'Rainy day deposit', 'A public bank', 50_000, 50_000, day(-6), { rate: 6.8, start: day(-353), matures: day(12), goalId: 'g1' }),
      own('own2', 'Fixed deposit', 'Two-year deposit', 'A public bank', 214_000, 200_000, day(-20), { rate: 7.1, start: day(-360), matures: day(370), bucket: 1 }),
      own('own3', 'Mutual fund', 'Index fund SIP', 'A fund house', 268_400, 216_000, day(-6), { units: 1342, price: 200, bucket: 4 }),
      own('own4', 'Mutual fund', 'Balanced fund', 'A fund house', 91_500, 84_000, day(-6), { units: 750, price: 122, bucket: 3 }),
      own('own5', 'Stocks', 'A few company shares', 'My broker', 47_250, 52_000, day(-6)),
      own('own6', 'Gold', 'Coin from Amma', '', 78_000, null, day(-130), { units: 6, price: 13_000 }),
      own('own7', 'PPF', 'PPF account', 'Post office', 186_000, 160_000, day(-40), { rate: 7.1, matures: day(3200), bucket: 2 }),
      own('own8', 'EPF', 'EPF from work', '', 342_000, null, day(-40), { bucket: 4 }),
      own('own9', 'Cash', 'Savings account', 'My bank', 64_000, 64_000, day(-2)),
    ], // prettier-ignore
    moves: [
      { id: 'mv1', holdingId: 'own3', kind: 'Put in', amount: rupees(108_000), date: day(-700) },
      { id: 'mv2', holdingId: 'own3', kind: 'Put in', amount: rupees(108_000), date: day(-330) },
      { id: 'mv3', holdingId: 'own5', kind: 'Put in', amount: rupees(52_000), date: day(-420) },
      { id: 'mv4', holdingId: 'own5', kind: 'Income', amount: rupees(640), date: day(-75) },
    ],
    buckets: [
      { monthly: rupees(45_000), multiple: 25, stage: 'build', years: 20, inflation: 6, growth: 10, contribution: rupees(15_000) },
    ], // prettier-ignore
    routine: [
      {
        wake: 390,
        sleep: 1380,
        workStart: 570,
        workEnd: 1110,
        workout: 1140,
        meals: { Breakfast: null, Lunch: 780, Snack: null, Dinner: null },
        cutOff: 7,
      },
    ],
    food: [{ diet: 'Vegetarian with eggs', avoid: ['Sesame'] }],
  };
}
