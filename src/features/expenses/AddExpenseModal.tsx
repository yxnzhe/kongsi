import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod/v4'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button, Input, Select, TextArea, Modal, Avatar } from '@/components/ui'
import { expenseService } from '@/services'
import { useAuthStore } from '@/stores'
import { cn } from '@/lib/utils'
import type { Expense, Group, GroupMember, SplitMethod } from '@/types'

interface AddExpenseModalProps {
  isOpen: boolean
  onClose: () => void
  groupId: string
  group: Group
  members: GroupMember[]
  expense?: Expense | null
}

const expenseSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  amount: z.number().positive('Amount must be positive'),
  category_id: z.string().optional(),
  expense_date: z.string().min(1, 'Date is required'),
  paid_by: z.string().min(1, 'Select who paid'),
  split_method: z.enum(['equal', 'custom', 'percentage', 'shares']),
  description: z.string().optional(),
  notes: z.string().optional(),
})

type ExpenseFormData = z.infer<typeof expenseSchema>

export function AddExpenseModal({ isOpen, onClose, groupId, group, members, expense }: AddExpenseModalProps) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [splitAmounts, setSplitAmounts] = useState<Record<string, number>>({})
  const [splitPercentages, setSplitPercentages] = useState<Record<string, number>>({})
  const [splitShares, setSplitShares] = useState<Record<string, number>>({})
  const [excludedMembers, setExcludedMembers] = useState<Set<string>>(new Set())

  const isEditing = !!expense
  const acceptedMembers = members.filter((m) => m.invitation_status === 'accepted' && m.user_id)

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', groupId],
    queryFn: () => expenseService.getCategories(groupId),
    enabled: isOpen,
  })

  const { register, handleSubmit, watch, reset, formState: { errors, isSubmitting } } = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      expense_date: new Date().toISOString().split('T')[0],
      paid_by: user?.id || '',
      split_method: 'equal',
    },
  })

  // When opening for edit, populate form with existing expense data
  useEffect(() => {
    if (isOpen && expense) {
      reset({
        title: expense.title,
        amount: expense.amount,
        category_id: expense.category_id || '',
        expense_date: expense.expense_date,
        paid_by: expense.paid_by,
        split_method: expense.split_method,
        description: expense.description || '',
        notes: expense.notes || '',
      })

      // Populate split values from existing splits
      if (expense.splits) {
        const includedUserIds = new Set(expense.splits.map((s) => s.user_id))
        const allMemberIds = acceptedMembers.map((m) => m.user_id!)
        setExcludedMembers(new Set(allMemberIds.filter((id) => !includedUserIds.has(id))))

        const amounts: Record<string, number> = {}
        const percentages: Record<string, number> = {}
        const shares: Record<string, number> = {}
        expense.splits.forEach((s) => {
          amounts[s.user_id] = s.amount
          percentages[s.user_id] = s.percentage ?? 0
          shares[s.user_id] = s.shares ?? 1
        })
        setSplitAmounts(amounts)
        setSplitPercentages(percentages)
        setSplitShares(shares)
      }
    } else if (isOpen && !expense) {
      reset({
        expense_date: new Date().toISOString().split('T')[0],
        paid_by: user?.id || '',
        split_method: 'equal',
      })
      setExcludedMembers(new Set())
    }
  }, [isOpen, expense?.id])

  const amount = watch('amount')
  const splitMethod = watch('split_method') as SplitMethod

  // Auto-recalculate splits when amount/method/exclusions change (only for non-edit or when user changes method)
  useEffect(() => {
    if (isEditing && splitMethod === expense?.split_method) return
    const memberIds = acceptedMembers.map((m) => m.user_id!).filter((id) => !excludedMembers.has(id))
    const equalAmount = amount && memberIds.length > 0 ? Math.round((amount / memberIds.length) * 100) / 100 : 0
    const equalPercentage = memberIds.length > 0 ? Math.round((100 / memberIds.length) * 100) / 100 : 0

    const amounts: Record<string, number> = {}
    const percentages: Record<string, number> = {}
    const shares: Record<string, number> = {}

    memberIds.forEach((id) => {
      amounts[id] = equalAmount
      percentages[id] = equalPercentage
      shares[id] = 1
    })

    if (splitMethod === 'equal') setSplitAmounts(amounts)
    if (splitMethod === 'percentage') setSplitPercentages(percentages)
    if (splitMethod === 'shares') setSplitShares(shares)
  }, [amount, splitMethod, excludedMembers, acceptedMembers.length])

  const buildSplits = (data: ExpenseFormData) => {
    const memberIds = acceptedMembers.map((m) => m.user_id!).filter((id) => !excludedMembers.has(id))
    let splits: Array<{ user_id: string; amount: number; percentage?: number; shares?: number }> = []

    if (data.split_method === 'equal') {
      const splitAmount = Math.round((data.amount / memberIds.length) * 100) / 100
      splits = memberIds.map((id) => ({ user_id: id, amount: splitAmount }))
    } else if (data.split_method === 'custom') {
      splits = memberIds.map((id) => ({ user_id: id, amount: splitAmounts[id] || 0 }))
    } else if (data.split_method === 'percentage') {
      splits = memberIds.map((id) => ({
        user_id: id,
        amount: Math.round((data.amount * (splitPercentages[id] || 0) / 100) * 100) / 100,
        percentage: splitPercentages[id] || 0,
      }))
    } else if (data.split_method === 'shares') {
      const totalShares = memberIds.reduce((sum, id) => sum + (splitShares[id] || 0), 0)
      splits = memberIds.map((id) => ({
        user_id: id,
        amount: totalShares > 0 ? Math.round((data.amount * (splitShares[id] || 0) / totalShares) * 100) / 100 : 0,
        shares: splitShares[id] || 0,
      }))
    }

    return splits
  }

  const saveMutation = useMutation({
    mutationFn: async (data: ExpenseFormData) => {
      const splits = buildSplits(data)

      if (isEditing) {
        return expenseService.updateExpense(expense.id, {
          title: data.title,
          amount: data.amount,
          currency: group.currency,
          category_id: data.category_id || undefined,
          expense_date: data.expense_date,
          paid_by: data.paid_by,
          split_method: data.split_method,
          description: data.description,
          notes: data.notes,
          splits,
        }, user!.id)
      }

      return expenseService.createExpense({
        group_id: groupId,
        title: data.title,
        amount: data.amount,
        currency: group.currency,
        category_id: data.category_id || undefined,
        expense_date: data.expense_date,
        paid_by: data.paid_by,
        split_method: data.split_method,
        description: data.description,
        notes: data.notes,
        splits,
      }, user!.id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses', groupId] })
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] })
      queryClient.invalidateQueries({ queryKey: ['recent-expenses'] })
      onClose()
    },
  })

  const toggleExclude = (userId: string) => {
    setExcludedMembers((prev) => {
      const next = new Set(prev)
      if (next.has(userId)) next.delete(userId)
      else next.add(userId)
      return next
    })
  }

  const categoryOptions = [
    { value: '', label: 'Select category' },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ]

  const memberOptions = acceptedMembers.map((m) => ({
    value: m.user_id!,
    label: m.profile?.full_name || m.user_id!,
  }))

  const splitMethodOptions = [
    { value: 'equal', label: 'Equal Split' },
    { value: 'custom', label: 'Custom Amount' },
    { value: 'percentage', label: 'Percentage' },
    { value: 'shares', label: 'Shares' },
  ]

  const activeMemberIds = acceptedMembers.map((m) => m.user_id!).filter((id) => !excludedMembers.has(id))

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEditing ? 'Edit Expense' : 'Add Expense'} size="lg">
      <form onSubmit={handleSubmit((data: ExpenseFormData) => saveMutation.mutateAsync(data))} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input id="title" label="Title" placeholder="e.g. Dinner" error={errors.title?.message} {...register('title')} />
          <Input id="amount" label="Amount" type="number" step="0.01" placeholder="0.00" prefix={group.currency} error={errors.amount?.message} {...register('amount', { valueAsNumber: true })} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select id="category_id" label="Category" options={categoryOptions} {...register('category_id')} />
          <Input id="expense_date" label="Date" type="date" error={errors.expense_date?.message} {...register('expense_date')} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select id="paid_by" label="Paid By" options={memberOptions} error={errors.paid_by?.message} {...register('paid_by')} />
          <Select id="split_method" label="Split Method" options={splitMethodOptions} {...register('split_method')} />
        </div>

        {/* Split details */}
        <div className="rounded-lg border border-gray-200 p-4">
          <h4 className="mb-3 text-sm font-medium text-gray-700">Split Details</h4>
          <div className="space-y-2">
            {acceptedMembers.map((member) => {
              const isExcluded = excludedMembers.has(member.user_id!)
              return (
                <div key={member.user_id} className={cn('flex items-center gap-3 rounded-lg p-2', isExcluded && 'opacity-50')}>
                  <button type="button" onClick={() => toggleExclude(member.user_id!)} className="flex-shrink-0">
                    <Avatar name={member.profile?.full_name || ''} src={member.profile?.avatar_url} size="sm" />
                  </button>
                  <span className="min-w-0 flex-1 truncate text-sm text-gray-700">{member.profile?.full_name}</span>
                  {!isExcluded && splitMethod === 'equal' && amount && (
                    <span className="text-sm text-gray-600">
                      {group.currency} {(amount / activeMemberIds.length).toFixed(2)}
                    </span>
                  )}
                  {!isExcluded && splitMethod === 'custom' && (
                    <input
                      type="number" step="0.01" className="w-24 rounded-lg border border-gray-200 px-2 py-1 text-right text-sm"
                      value={splitAmounts[member.user_id!] || ''}
                      onChange={(e) => setSplitAmounts((prev) => ({ ...prev, [member.user_id!]: Number(e.target.value) }))}
                    />
                  )}
                  {!isExcluded && splitMethod === 'percentage' && (
                    <div className="flex items-center gap-1">
                      <input
                        type="number" step="0.01" className="w-20 rounded-lg border border-gray-200 px-2 py-1 text-right text-sm"
                        value={splitPercentages[member.user_id!] || ''}
                        onChange={(e) => setSplitPercentages((prev) => ({ ...prev, [member.user_id!]: Number(e.target.value) }))}
                      />
                      <span className="text-xs text-gray-400">%</span>
                    </div>
                  )}
                  {!isExcluded && splitMethod === 'shares' && (
                    <input
                      type="number" step="1" className="w-20 rounded-lg border border-gray-200 px-2 py-1 text-right text-sm"
                      value={splitShares[member.user_id!] || ''}
                      onChange={(e) => setSplitShares((prev) => ({ ...prev, [member.user_id!]: Number(e.target.value) }))}
                    />
                  )}
                </div>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-gray-400">Click on an avatar to exclude/include a member</p>
        </div>

        <TextArea id="notes" label="Notes" placeholder="Optional notes..." rows={2} {...register('notes')} />

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" isLoading={isSubmitting || saveMutation.isPending}>
            {isEditing ? 'Save Changes' : 'Add Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
