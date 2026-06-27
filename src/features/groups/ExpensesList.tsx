import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Receipt, Pencil, Trash2 } from 'lucide-react'
import { Button, Card, EmptyState, ListSkeleton } from '@/components/ui'
import { expenseService } from '@/services'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useAuthStore } from '@/stores'
import { AddExpenseModal } from '../expenses/AddExpenseModal'
import type { Expense, Group, GroupMember } from '@/types'

interface ExpensesListProps {
  groupId: string
  group: Group
  members: GroupMember[]
}

export function ExpensesList({ groupId, group, members }: ExpensesListProps) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [showModal, setShowModal] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)

  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ['expenses', groupId],
    queryFn: () => expenseService.getExpenses(groupId),
  })

  const deleteMutation = useMutation({
    mutationFn: (expenseId: string) => expenseService.deleteExpense(expenseId, groupId, user!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses', groupId] })
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] })
    },
  })

  const openEdit = (expense: Expense) => {
    setEditingExpense(expense)
    setShowModal(true)
  }

  const openAdd = () => {
    setEditingExpense(null)
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingExpense(null)
  }

  /** Get the current user's split amount for an expense */
  const getUserSplit = (expense: Expense): number | null => {
    if (!user || !expense.splits) return null
    const split = expense.splits.find((s) => s.user_id === user.id)
    return split ? split.amount : null
  }

  if (isLoading) return <ListSkeleton />

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={openAdd}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Expense
        </Button>
      </div>

      {expenses.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No expenses yet"
          description="Add your first expense to start tracking."
          action={
            <Button size="sm" onClick={openAdd}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Expense
            </Button>
          }
        />
      ) : (
        <Card padding="none">
          <ul className="divide-y divide-gray-100">
            {expenses.map((expense) => {
              const userSplit = getUserSplit(expense)
              const isPayer = expense.paid_by === user?.id
              const canEdit = expense.created_by === user?.id

              return (
                <li
                  key={expense.id}
                  className="group flex items-center justify-between px-6 py-3 hover:bg-gray-50 transition-colors cursor-pointer"
                  onClick={() => openEdit(expense)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
                      <Receipt className="h-5 w-5 text-gray-500" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-900">{expense.title}</p>
                      <p className="text-xs text-gray-500">
                        Paid by {expense.paid_by_profile?.full_name || 'Unknown'} &middot; {formatDate(expense.expense_date)}
                      </p>
                    </div>
                  </div>
                  <div className="ml-4 flex items-center gap-3">
                    <div className="text-right">
                      {userSplit !== null ? (
                        <>
                          <p className={`text-sm font-semibold ${isPayer ? 'text-green-600' : 'text-red-600'}`}>
                            {isPayer ? '+' : '-'}{formatCurrency(isPayer ? expense.amount - userSplit : userSplit, expense.currency)}
                          </p>
                          <p className="text-xs text-gray-400">
                            of {formatCurrency(expense.amount, expense.currency)}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm font-semibold text-gray-900">
                          {formatCurrency(expense.amount, expense.currency)}
                        </p>
                      )}
                    </div>
                    {canEdit && (
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => { e.stopPropagation(); openEdit(expense) }}
                          className="rounded p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-600"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            if (confirm('Delete this expense?')) deleteMutation.mutate(expense.id)
                          }}
                          className="rounded p-1 text-gray-400 hover:bg-red-100 hover:text-red-600"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      <AddExpenseModal
        isOpen={showModal}
        onClose={closeModal}
        groupId={groupId}
        group={group}
        members={members}
        expense={editingExpense}
      />
    </div>
  )
}
