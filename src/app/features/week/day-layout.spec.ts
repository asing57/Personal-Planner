import { layOutDay } from './day-layout';

const event = (id: string, start: number, minutes: number) => ({
  id,
  title: id,
  date: '2026-12-25',
  start,
  minutes,
});
const lanes = (...events: ReturnType<typeof event>[]) =>
  layOutDay(events).map(({ event: { id }, lane, lanes }) => [id, lane, lanes]);

describe('day layout', () => {
  it('gives separate events the full width', () => {
    expect(lanes(event('a', 540, 60), event('b', 600, 60))).toEqual([
      ['a', 0, 1],
      ['b', 0, 1],
    ]);
  });
  it('puts overlapping events side by side and reuses a free lane', () => {
    expect(lanes(event('a', 540, 120), event('b', 570, 30), event('c', 610, 30))).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
      ['c', 1, 2],
    ]);
  });
});
