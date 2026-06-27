import { supabase } from '@/lib/supabase'
import type { Payment, CreatePaymentInput } from '@/types'

export const settlementService = {
  async getPayments(groupId: string): Promise<Payment[]> {
    const { data, error } = await supabase
      .from('payments')
      .select('*, paid_by_profile:profiles!payments_paid_by_fkey(*), paid_to_profile:profiles!payments_paid_to_fkey(*)')
      .eq('group_id', groupId)
      .order('payment_date', { ascending: false })
    if (error) throw error
    return data as unknown as Payment[]
  },

  async createPayment(input: CreatePaymentInput, userId: string): Promise<Payment> {
    const { data, error } = await supabase
      .from('payments')
      .insert({ ...input, paid_by: userId, status: 'confirmed' })
      .select()
      .single()
    if (error) throw error

    // Log activity
    await supabase.from('activity_logs').insert({
      group_id: input.group_id,
      user_id: userId,
      action: `recorded a settlement`,
      entity_type: 'payment',
      entity_id: data.id,
    })

    // Notify the recipient
    const { data: group } = await supabase
      .from('groups')
      .select('name')
      .eq('id', input.group_id)
      .single()

    await supabase.from('notifications').insert({
      user_id: input.paid_to,
      type: 'settlement_recorded' as const,
      title: 'Settlement Recorded',
      message: `A settlement has been recorded in "${group?.name}"`,
      data: { group_id: input.group_id, payment_id: data.id },
    })

    return data as Payment
  },

  async updatePaymentStatus(paymentId: string, status: 'confirmed' | 'rejected'): Promise<void> {
    const { error } = await supabase
      .from('payments')
      .update({ status })
      .eq('id', paymentId)
    if (error) throw error
  },

  async getGroupBalances(groupId: string): Promise<Map<string, number>> {
    const balances = new Map<string, number>()

    // Get all expenses with splits
    const { data: expenses } = await supabase
      .from('expenses')
      .select('paid_by, amount, splits:expense_splits(user_id, amount)')
      .eq('group_id', groupId)

    if (expenses) {
      for (const expense of expenses) {
        // The payer is owed money
        balances.set(expense.paid_by, (balances.get(expense.paid_by) || 0) + Number(expense.amount))

        // Each split participant owes money
        const splits = expense.splits as unknown as Array<{ user_id: string; amount: number }>
        if (splits) {
          for (const split of splits) {
            balances.set(split.user_id, (balances.get(split.user_id) || 0) - Number(split.amount))
          }
        }
      }
    }

    // Factor in confirmed payments
    const { data: payments } = await supabase
      .from('payments')
      .select('paid_by, paid_to, amount')
      .eq('group_id', groupId)
      .eq('status', 'confirmed')

    if (payments) {
      for (const payment of payments) {
        balances.set(payment.paid_by, (balances.get(payment.paid_by) || 0) + Number(payment.amount))
        balances.set(payment.paid_to, (balances.get(payment.paid_to) || 0) - Number(payment.amount))
      }
    }

    return balances
  },
}
