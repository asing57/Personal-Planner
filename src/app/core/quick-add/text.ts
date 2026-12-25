/** Small helpers for taking understood words out of a line. */
export interface Span {
  index: number;
  length: number;
}

export const cut = (text: string, spans: readonly Span[]): string =>
  tidy(
    [...spans]
      .sort((a, b) => b.index - a.index)
      .reduce((t, s) => `${t.slice(0, s.index)} ${t.slice(s.index + s.length)}`, text),
  );

/** Joins gaps and drops punctuation left hanging at either end. */
export const tidy = (text: string): string =>
  text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^[\s,;:.\-–]+|[\s,;:\-–]+$/g, '');

export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
