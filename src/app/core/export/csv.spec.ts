import { toCsv } from './csv';

describe('toCsv', () => {
  it('quotes commas, quotes and line breaks', () =>
    expect(toCsv([['a,b', 'say "hi"', 'x\ny', 4.5]])).toBe(
      '\uFEFF"a,b","say ""hi""","x\ny",4.5\r\n',
    ));
  it('stops text from running as a formula', () =>
    expect(toCsv([['=HYPERLINK("http://x")', '-1+2', '@a']])).toBe(
      `\uFEFF"'=HYPERLINK(""http://x"")",'-1+2,'@a\r\n`,
    ));
});
