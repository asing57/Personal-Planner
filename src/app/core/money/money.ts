/** Whole paise. 100 paise = 1 rupee. Always an integer. */
export type Paise = number;

export const rupees = (amount: number): Paise => Math.round(amount * 100);

const WHOLE = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** ₹1,25,000 with Indian grouping. Paise appear only when there are some. */
export function formatPaise(amount: Paise): string {
  const absolute = Math.abs(amount);
  const paise = absolute % 100;
  const text =
    WHOLE.format((absolute - paise) / 100) + (paise ? `.${String(paise).padStart(2, '0')}` : '');
  return `${amount < 0 ? '−' : ''}₹${text}`;
}

/** Reads what a person types, such as "1,250" or "₹99.50". Returns null when it is not a positive amount. */
export function parseRupees(text: string): Paise | null {
  const cleaned = text.replace(/[₹,\s]/g, '');
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const amount = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return amount > 0 ? amount : null;
}
