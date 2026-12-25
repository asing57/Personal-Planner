import { IsoDate } from '../dates/dates';
import { Draft, DraftKind } from './draft';
import { readLine, Reading } from './read-line';

/** One typed line: what the rules read, and the draft with the person's corrections. */
export interface Entry {
  text: string;
  reading: Reading;
  draft: Draft;
}

export function newEntry(text: string, today: IsoDate): Entry {
  const reading = readLine(text, today);
  return { text, reading, draft: reading.draft };
}

/** Reads the line again after more typing, without losing corrections. */
export function retype(entry: Entry, text: string, today: IsoDate): Entry {
  if (!text.trim()) return newEntry(text, today);
  const chosen = entry.draft.kind === entry.reading.draft.kind ? undefined : entry.draft.kind;
  return reread(entry, text, today, chosen);
}

/** The person chose another kind, so the line is read again as that kind. */
export const switchKind = (entry: Entry, kind: DraftKind, today: IsoDate): Entry =>
  reread(entry, entry.text, today, kind);

function reread(entry: Entry, text: string, today: IsoDate, kind?: DraftKind): Entry {
  const base = readLine(text, today);
  // The reading keeps the rules' own kind, so a later look can tell that the person changed it.
  const read = kind ? readLine(text, today, kind).draft : base.draft;
  const before = kindReading(entry, today);
  const corrections = Object.fromEntries(
    Object.entries(entry.draft).filter(
      ([key, value]) => key !== 'kind' && value !== before[key as keyof Draft],
    ),
  );
  return { text, reading: base, draft: { ...read, ...corrections } };
}

/** What the rules had filled in for the kind now showing. */
const kindReading = ({ text, reading, draft }: Entry, today: IsoDate): Draft =>
  draft.kind === reading.draft.kind ? reading.draft : readLine(text, today, draft.kind).draft;

/** "Clear your head": one entry for each line with words. Lines reviewed before keep their corrections. */
export function readLines(text: string, today: IsoDate, before: readonly Entry[] = []): Entry[] {
  const reusable = [...before];
  return text
    .split(/\r?\n/)
    .filter((line) => /[\p{L}\p{N}]/u.test(line))
    .map((line) => {
      const at = reusable.findIndex((entry) => entry.text === line);
      return at < 0 ? newEntry(line, today) : reusable.splice(at, 1)[0];
    });
}
