import { supabase } from '@/lib/supabase'
import type { Expense, Category, ExpenseComment, CreateExpenseInput } from '@/types'

export const expenseService = {
  async getExpenses(groupId: string): Promise<Expense[]> {
    const { data, error } = await supabase
      .from('expenses')
      .select('*, category:categories(*), paid_by_profile:profiles!expenses_paid_by_fkey(*), splits:expense_splits(*, profile:profiles(*))')
      .eq('group_id', groupId)
      .order('expense_date', { ascending: false })
    if (error) throw error
    return data as unknown as Expense[]
  },

  async getExpense(expenseId: string): Promise<Expense> {
    const { data, error } = await supabase
      .from('expenses')
      .select('*, category:categories(*), paid_by_profile:profiles!expenses_paid_by_fkey(*), splits:expense_splits(*, profile:profiles(*))')
      .eq('id', expenseId)
      .single()
    if (error) throw error
    return data as unknown as Expense
  },

  async createExpense(input: CreateExpenseInput, userId: string): Promise<Expense> {
    const { splits, ...expenseData } = input
    const { data, error } = await supabase
      .from('expenses')
      .insert({ ...expenseData, created_by: userId })
      .select()
      .single()
    if (error) throw error

    // Insert splits
    if (splits.length > 0) {
      const { error: splitsError } = await supabase
        .from('expense_splits')
        .insert(splits.map((s) => ({ ...s, expense_id: data.id })))
      if (splitsError) throw splitsError
    }

    // Log activity
    await supabase.from('activity_logs').insert({
      group_id: input.group_id,
      user_id: userId,
      action: `added "${input.title}"`,
      entity_type: 'expense',
      entity_id: data.id,
    })

    // Notify group members
    const { data: members } = await supabase
      .from('group_members')
      .select('user_id')
      .eq('group_id', input.group_id)
      .eq('invitation_status', 'accepted')
      .neq('user_id', userId)

    if (members && members.length > 0) {
      const { data: group } = await supabase
        .from('groups')
        .select('name')
        .eq('id', input.group_id)
        .single()

      await supabase.from('notifications').insert(
        members.map((m) => ({
          user_id: m.user_id,
          type: 'expense_created' as const,
          title: 'New Expense',
          message: `"${input.title}" was added to "${group?.name}"`,
          data: { group_id: input.group_id, expense_id: data.id },
        }))
      )
    }

    return data as Expense
  },

  async updateExpense(expenseId: string, input: Partial<CreateExpenseInput>, userId: string): Promise<Expense> {
    const { splits, ...expenseData } = input
    const { data, error } = await supabase
      .from('expenses')
      .update(expenseData)
      .eq('id', expenseId)
      .select()
      .single()
    if (error) throw error

    if (splits) {
      // Delete old splits and insert new ones
      await supabase.from('expense_splits').delete().eq('expense_id', expenseId)
      if (splits.length > 0) {
        await supabase.from('expense_splits').insert(
          splits.map((s) => ({ ...s, expense_id: expenseId }))
        )
      }
    }

    // Log activity
    if (data.group_id) {
      await supabase.from('activity_logs').insert({
        group_id: data.group_id,
        user_id: userId,
        action: `updated "${data.title}"`,
        entity_type: 'expense',
        entity_id: expenseId,
      })
    }

    return data as Expense
  },

  async deleteExpense(expenseId: string, groupId: string, userId: string): Promise<void> {
    const { error } = await supabase.from('expenses').delete().eq('id', expenseId)
    if (error) throw error

    await supabase.from('activity_logs').insert({
      group_id: groupId,
      user_id: userId,
      action: 'deleted an expense',
      entity_type: 'expense',
      entity_id: expenseId,
    })
  },

  async getCategories(groupId?: string): Promise<Category[]> {
    let query = supabase.from('categories').select('*').order('name')
    if (groupId) {
      query = query.or(`is_default.eq.true,group_id.eq.${groupId}`)
    } else {
      query = query.eq('is_default', true)
    }
    const { data, error } = await query
    if (error) throw error
    return data
  },

  async createCategory(name: string, groupId: string, userId: string): Promise<Category> {
    const { data, error } = await supabase
      .from('categories')
      .insert({ name, group_id: groupId, created_by: userId, is_default: false })
      .select()
      .single()
    if (error) throw error
    return data
  },

  async getComments(expenseId: string): Promise<ExpenseComment[]> {
    const { data, error } = await supabase
      .from('expense_comments')
      .select('*, profile:profiles(*)')
      .eq('expense_id', expenseId)
      .order('created_at', { ascending: true })
    if (error) throw error
    return data.map((c: Record<string, unknown>) => ({ ...c, profile: c.profile })) as ExpenseComment[]
  },

  async addComment(expenseId: string, content: string, userId: string, groupId: string): Promise<ExpenseComment> {
    const { data, error } = await supabase
      .from('expense_comments')
      .insert({ expense_id: expenseId, user_id: userId, content })
      .select('*, profile:profiles(*)')
      .single()
    if (error) throw error

    // Log activity
    await supabase.from('activity_logs').insert({
      group_id: groupId,
      user_id: userId,
      action: 'commented on an expense',
      entity_type: 'comment',
      entity_id: data.id,
    })

    return data as unknown as ExpenseComment
  },

  async uploadReceipt(expenseId: string, file: File): Promise<string> {
    const fileExt = file.name.split('.').pop()
    const filePath = `${expenseId}/receipt.${fileExt}`
    const { error } = await supabase.storage.from('receipts').upload(filePath, file, { upsert: true })
    if (error) throw error
    const { data } = supabase.storage.from('receipts').getPublicUrl(filePath)
    return data.publicUrl
  },

  async getRecentExpenses(userId: string, limit = 10): Promise<Expense[]> {
    const { data, error } = await supabase
      .from('expenses')
      .select('*, category:categories(*), paid_by_profile:profiles!expenses_paid_by_fkey(*), splits:expense_splits(*, profile:profiles(*))')
      .or(`paid_by.eq.${userId},splits.user_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw error
    return data as unknown as Expense[]
  },
}
