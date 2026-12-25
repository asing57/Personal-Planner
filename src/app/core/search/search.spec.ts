import { search } from './search';

const items = [
  { kind: 'task', id: '1', title: 'Renew bike insurance', date: '2026-12-26' },
  { kind: 'expense', id: '2', title: 'Lunch near office', extra: 'Food', date: '2026-12-25' },
  { kind: 'expense', id: '3', title: 'Dinner with friends', extra: 'Food', date: '2026-12-19' },
  { kind: 'task', id: '4', title: 'Office lunch plan', date: '2026-12-01' },
];
const ids = (query: string) => search(items, query).map((item) => item.id);

describe('search', () => {
  it('needs every word, in any order and any case', () => {
    expect(ids('INSURANCE bike')).toEqual(['1']);
    expect(ids('bike lunch')).toEqual([]);
  });
  it('puts titles that start with the word first', () => expect(ids('lunch')).toEqual(['2', '4']));
  it('finds by category, newest first', () => expect(ids('food')).toEqual(['2', '3']));
  it('ignores accents', () =>
    expect(search([{ kind: 'x', id: '9', title: 'Café bill' }], 'cafe')).toHaveLength(1));
  it('finds nothing for an empty search', () => expect(ids('  ')).toEqual([]));
});
