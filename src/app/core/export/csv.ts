/** One table as text for Excel or Google Sheets. */
export function toCsv(rows: readonly (readonly (string | number)[])[]): string {
  // The first mark tells Excel that the text is UTF-8, so ₹ and Hindi stay readable.
  return '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

function cell(value: string | number): string {
  if (typeof value === 'number') return String(value);
  // A spreadsheet would run text that starts like a formula.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}
