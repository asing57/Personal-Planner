import { IsoDate } from '../dates/dates';

/** Something that can be found, whatever kind it is. */
export interface Findable {
  kind: string;
  id: string;
  title: string;
  /** Other words that should lead here, such as a category. */
  extra?: string;
  date?: IsoDate;
}

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Every word must appear. Titles that start with the words come first, then the newest. */
export function search<T extends Findable>(items: readonly T[], query: string, limit = 30): T[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return items
    .flatMap((item) => {
      const title = plain(item.title);
      const all = `${title} ${plain(item.extra ?? '')}`;
      if (!words.every((word) => all.includes(word))) return [];
      const rank = title.startsWith(words[0]) ? 0 : title.includes(words[0]) ? 1 : 2;
      return [{ item, rank }];
    })
    .sort((a, b) => a.rank - b.rank || (b.item.date ?? '').localeCompare(a.item.date ?? ''))
    .slice(0, limit)
    .map(({ item }) => item);
}
