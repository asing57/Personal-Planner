import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { PurchaseStore } from './payments.ts';

/** Purchases in the database. Every question names the person or the order, because this client skips the row rules. */
// deno-lint-ignore no-explicit-any
export function purchaseStore(admin: SupabaseClient<any, any, any>): PurchaseStore {
  const table = () => admin.from('purchases');
  return {
    async paidBy(userId) {
      const { data, error } = await table()
        .select('offer, expires_at')
        .eq('user_id', userId)
        .eq('status', 'paid');
      if (error) throw error;
      return data;
    },
    async countSince(userId, since) {
      const { count, error } = await table()
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('created_at', since);
      if (error) throw error;
      return count ?? 0;
    },
    async add(row) {
      const { error } = await table().insert(row);
      if (error) throw error;
    },
    async find(orderId) {
      const { data, error } = await table()
        .select('user_id, offer, amount, status, razorpay_order_id, expires_at')
        .eq('razorpay_order_id', orderId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async markPaid(orderId, paymentId, paidAt, expiresAt) {
      const { error } = await table()
        .update({
          status: 'paid',
          razorpay_payment_id: paymentId,
          paid_at: paidAt,
          expires_at: expiresAt,
        })
        .eq('razorpay_order_id', orderId)
        .in('status', ['created', 'failed']);
      if (error) throw error;
    },
    async markRefunded(orderId) {
      const { error } = await table()
        .update({ status: 'refunded' })
        .eq('razorpay_order_id', orderId);
      if (error) throw error;
    },
  };
}
