import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus, Banknote } from 'lucide-react'
import { Button, Card, Avatar, Badge, EmptyState, ListSkeleton } from '@/components/ui'
import { settlementService } from '@/services'
import { formatCurrency, formatDate } from '@/lib/utils'
import { RecordSettlementModal } from '../settlements/RecordSettlementModal'
import type { Group, GroupMember } from '@/types'

interface SettlementsListProps {
  groupId: string
  group: Group
  members: GroupMember[]
}

const statusVariant = {
  pending: 'warning' as const,
  confirmed: 'success' as const,
  rejected: 'danger' as const,
}

export function SettlementsList({ groupId, group, members }: SettlementsListProps) {
  const [showRecord, setShowRecord] = useState(false)

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['payments', groupId],
    queryFn: () => settlementService.getPayments(groupId),
  })

  if (isLoading) return <ListSkeleton />

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowRecord(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Record Settlement
        </Button>
      </div>

      {payments.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title="No settlements yet"
          description="Record a settlement when someone pays their share."
        />
      ) : (
        <Card padding="none">
          <ul className="divide-y divide-gray-100">
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between px-6 py-3">
                <div className="flex items-center gap-3">
                  <Avatar name={payment.paid_by_profile?.full_name || 'Unknown'} src={payment.paid_by_profile?.avatar_url} size="sm" />
                  <div>
                    <p className="text-sm text-gray-900">
                      <span className="font-medium">{payment.paid_by_profile?.full_name}</span>
                      {' paid '}
                      <span className="font-medium">{payment.paid_to_profile?.full_name}</span>
                    </p>
                    <p className="text-xs text-gray-500">
                      {payment.method.replace('_', ' ')} &middot; {formatDate(payment.payment_date)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-gray-900">{formatCurrency(payment.amount, payment.currency)}</span>
                  <Badge variant={statusVariant[payment.status]}>{payment.status}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <RecordSettlementModal
        isOpen={showRecord}
        onClose={() => setShowRecord(false)}
        groupId={groupId}
        group={group}
        members={members}
      />
    </div>
  )
}
