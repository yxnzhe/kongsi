import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Receipt } from 'lucide-react'
import { Button, Card, EmptyState, ListSkeleton } from '@/components/ui'
import { expenseService } from '@/services'
import { formatCurrency, formatDate } from '@/lib/utils'
import { AddExpenseModal } from '../expenses/AddExpenseModal'
import type { Group, GroupMember } from '@/types'

interface ExpensesListProps {
  groupId: string
  group: Group
  members: GroupMember[]
}

export function ExpensesList({ groupId, group, members }: ExpensesListProps) {
  const [showAdd, setShowAdd] = useState(false)

  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ['expenses', groupId],
    queryFn: () => expenseService.getExpenses(groupId),
  })

  if (isLoading) return <ListSkeleton />

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowAdd(true)}>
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
            <Button size="sm" onClick={() => setShowAdd(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Expense
            </Button>
          }
        />
      ) : (
        <Card padding="none">
          <ul className="divide-y divide-gray-100">
            {expenses.map((expense) => (
              <li key={expense.id} className="flex items-center justify-between px-6 py-3 hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
                    <Receipt className="h-5 w-5 text-gray-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">{expense.title}</p>
                    <p className="text-xs text-gray-500">
                      Paid by {expense.paid_by_profile?.full_name} &middot; {formatDate(expense.expense_date)}
                    </p>
                  </div>
                </div>
                <div className="ml-4 text-right">
                  <p className="text-sm font-semibold text-gray-900">{formatCurrency(expense.amount, expense.currency)}</p>
                  <p className="text-xs text-gray-500 capitalize">{expense.split_method} split</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <AddExpenseModal
        isOpen={showAdd}
        onClose={() => setShowAdd(false)}
        groupId={groupId}
        group={group}
        members={members}
      />
    </div>
  )
}
