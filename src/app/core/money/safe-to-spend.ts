import { Paise } from './money';

export interface FixedPayment {
  amount: Paise;
  /** Card bills only: the part already logged as expenses in this app. */
  alreadyLogged?: Paise;
}

export interface SafeToSpendInput {
  takeHome: Paise;
  /** Everything due this cycle, paid or unpaid. */
  fixedPayments: readonly FixedPayment[];
  plannedSavings: Paise;
  /** Other expenses logged this cycle. Bill payments are not expenses. */
  expenses: readonly Paise[];
}

export interface SafeToSpend {
  takeHome: Paise;
  fixedPayments: Paise;
  plannedSavings: Paise;
  expenses: Paise;
  amount: Paise;
}

/** What a payment still takes out of this cycle, without counting logged card spending twice. */
export const remainderOf = (payment: FixedPayment): Paise =>
  Math.max(0, payment.amount - (payment.alreadyLogged ?? 0));

const sum = (amounts: readonly Paise[]): Paise =>
  amounts.reduce((total, amount) => total + amount, 0);

/** Paid status is deliberately not an input, so paying a bill cannot change the answer. */
export function safeToSpend(input: SafeToSpendInput): SafeToSpend {
  const fixedPayments = sum(input.fixedPayments.map(remainderOf));
  const expenses = sum(input.expenses);
  return {
    takeHome: input.takeHome,
    fixedPayments,
    plannedSavings: input.plannedSavings,
    expenses,
    amount: input.takeHome - fixedPayments - input.plannedSavings - expenses,
  };
}
