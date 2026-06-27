import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '@/stores'
import { groupService, expenseService, settlementService } from '@/services'
import { Card, CardSkeleton, Avatar, EmptyState } from '@/components/ui'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Link } from 'react-router-dom'
import { Users, Receipt, ArrowUpRight, ArrowDownLeft, Plus } from 'lucide-react'
import type { Expense } from '@/types'

export function DashboardPage() {
  const { user } = useAuthStore()

  const { data: groups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ['groups'],
    queryFn: groupService.getGroups,
  })

  const { data: recentExpenses = [], isLoading: expensesLoading } = useQuery({
    queryKey: ['recent-expenses', user?.id],
    queryFn: () => expenseService.getRecentExpenses(user!.id),
    enabled: !!user,
  })

  // Calculate balances across all groups
  const { data: allBalances = new Map(), isLoading: balancesLoading } = useQuery({
    queryKey: ['all-balances', groups.map(g => g.id)],
    queryFn: async () => {
      const combined = new Map<string, number>()
      for (const group of groups) {
        const balances = await settlementService.getGroupBalances(group.id)
        for (const [userId, balance] of balances) {
          combined.set(userId, (combined.get(userId) || 0) + balance)
        }
      }
      return combined
    },
    enabled: groups.length > 0,
  })

  const myBalance = user ? allBalances.get(user.id) || 0 : 0
  const totalOwed = myBalance > 0 ? myBalance : 0
  const totalOwe = myBalance < 0 ? Math.abs(myBalance) : 0

  const isLoading = groupsLoading || expensesLoading || balancesLoading

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50">
              <ArrowUpRight className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">You Owe</p>
              <p className="text-lg font-semibold text-red-600">{formatCurrency(totalOwe)}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-50">
              <ArrowDownLeft className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Owed to You</p>
              <p className="text-lg font-semibold text-green-600">{formatCurrency(totalOwed)}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
              <Users className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Active Groups</p>
              <p className="text-lg font-semibold text-gray-900">{groups.length}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50">
              <Receipt className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Recent Expenses</p>
              <p className="text-lg font-semibold text-gray-900">{recentExpenses.length}</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Expenses */}
        <Card padding="none">
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <h2 className="text-sm font-semibold text-gray-900">Recent Expenses</h2>
            <Link to="/groups" className="text-sm text-gray-500 hover:text-gray-700">View all</Link>
          </div>
          {recentExpenses.length === 0 ? (
            <div className="px-6 py-8">
              <EmptyState
                icon={Receipt}
                title="No expenses yet"
                description="Create a group and start adding expenses"
              />
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {recentExpenses.slice(0, 5).map((expense: Expense) => (
                <li key={expense.id} className="flex items-center justify-between px-6 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">{expense.title}</p>
                    <p className="text-xs text-gray-500">
                      {expense.paid_by_profile?.full_name} &middot; {formatDate(expense.expense_date)}
                    </p>
                  </div>
                  <span className="ml-4 text-sm font-medium text-gray-900">
                    {formatCurrency(expense.amount, expense.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Groups */}
        <Card padding="none">
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
            <h2 className="text-sm font-semibold text-gray-900">Your Groups</h2>
            <Link to="/groups" className="text-sm text-gray-500 hover:text-gray-700">View all</Link>
          </div>
          {groups.length === 0 ? (
            <div className="px-6 py-8">
              <EmptyState
                icon={Users}
                title="No groups yet"
                description="Create your first group to start sharing expenses"
                action={
                  <Link to="/groups" className="inline-flex items-center gap-1 text-sm font-medium text-gray-900 hover:underline">
                    <Plus className="h-4 w-4" />
                    Create Group
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {groups.slice(0, 5).map((group) => (
                <li key={group.id}>
                  <Link to={`/groups/${group.id}`} className="flex items-center gap-3 px-6 py-3 hover:bg-gray-50 transition-colors">
                    <Avatar name={group.name} src={group.avatar_url} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">{group.name}</p>
                      <p className="text-xs text-gray-500">{group.currency}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
