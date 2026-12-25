import { IsoDate } from '../dates/dates';
import { Cycle, dueDatesIn } from './cycle';
import { Paise } from './money';
import { FixedPayment, remainderOf } from './safe-to-spend';

export interface MonthlyBill {
  id: string;
  amount: Paise;
  /** Day of the month, 1-31. */
  dueDay: number;
  /** Nothing is due before this date. Without it, the bill has always been there. */
  firstDue?: IsoDate;
  /** Card bills only: the part already logged in this app. It belongs to one payment, not to every month. */
  alreadyLogged?: { dueDate: IsoDate; amount: Paise };
}

export interface PaidRecord {
  billId: string;
  dueDate: IsoDate;
}

/** One payment of a monthly bill. It can go straight into the safe-to-spend sum. */
export interface PaymentDue<B extends MonthlyBill> extends FixedPayment {
  bill: B;
  dueDate: IsoDate;
  paid: boolean;
  alreadyLogged: Paise;
  /** What this payment takes out of the cycle after logged card spending. */
  remainder: Paise;
}

/** Every payment that falls due in the range, paid or unpaid, earliest first. */
export function paymentsDue<B extends MonthlyBill>(
  bills: readonly B[],
  paid: readonly PaidRecord[],
  range: Cycle,
): PaymentDue<B>[] {
  return bills
    .flatMap((bill) =>
      dueDatesIn(range, bill.dueDay)
        .filter((dueDate) => !bill.firstDue || dueDate >= bill.firstDue)
        .map((dueDate) => {
          const logged = bill.alreadyLogged;
          const alreadyLogged = logged?.dueDate === dueDate ? logged.amount : 0;
          return {
            bill,
            dueDate,
            amount: bill.amount,
            paid: paid.some((record) => record.billId === bill.id && record.dueDate === dueDate),
            alreadyLogged,
            remainder: remainderOf({ amount: bill.amount, alreadyLogged }),
          };
        }),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
