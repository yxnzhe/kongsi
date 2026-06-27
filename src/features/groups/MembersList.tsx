import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2, Shield, Crown } from 'lucide-react'
import { Avatar, Badge, Card } from '@/components/ui'
import { groupService, settlementService } from '@/services'
import { formatCurrency, cn } from '@/lib/utils'
import type { GroupMember } from '@/types'

interface MembersListProps {
  groupId: string
  members: GroupMember[]
  canManage: boolean
}

export function MembersList({ groupId, members, canManage }: MembersListProps) {
  const queryClient = useQueryClient()

  const { data: balances = new Map() } = useQuery({
    queryKey: ['group-balances', groupId],
    queryFn: () => settlementService.getGroupBalances(groupId),
  })

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => groupService.removeMember(memberId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['group-members', groupId] }),
  })

  const acceptedMembers = members.filter((m) => m.invitation_status === 'accepted')
  const pendingMembers = members.filter((m) => m.invitation_status === 'pending')

  const roleIcon = (role: string) => {
    if (role === 'owner') return <Crown className="h-3.5 w-3.5 text-amber-500" />
    if (role === 'admin') return <Shield className="h-3.5 w-3.5 text-blue-500" />
    return null
  }

  return (
    <div className="space-y-4">
      <Card padding="none">
        <div className="border-b border-gray-100 px-6 py-3">
          <h3 className="text-sm font-medium text-gray-700">Members ({acceptedMembers.length})</h3>
        </div>
        <ul className="divide-y divide-gray-100">
          {acceptedMembers.map((member) => {
            const balance = balances.get(member.user_id!) || 0
            return (
              <li key={member.id} className="flex items-center justify-between px-6 py-3">
                <div className="flex items-center gap-3">
                  <Avatar name={member.profile?.full_name || 'Unknown'} src={member.profile?.avatar_url} size="sm" />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-gray-900">{member.profile?.full_name}</span>
                      {roleIcon(member.role)}
                    </div>
                    <p className="text-xs text-gray-500">{member.profile?.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cn('text-sm font-medium', balance > 0 ? 'text-green-600' : balance < 0 ? 'text-red-600' : 'text-gray-400')}>
                    {balance > 0 ? '+' : ''}{formatCurrency(balance)}
                  </span>
                  {canManage && member.role !== 'owner' && (
                    <button onClick={() => removeMutation.mutate(member.id)} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </Card>

      {pendingMembers.length > 0 && (
        <Card padding="none">
          <div className="border-b border-gray-100 px-6 py-3">
            <h3 className="text-sm font-medium text-gray-700">Pending Invitations ({pendingMembers.length})</h3>
          </div>
          <ul className="divide-y divide-gray-100">
            {pendingMembers.map((member) => (
              <li key={member.id} className="flex items-center justify-between px-6 py-3">
                <div className="flex items-center gap-3">
                  <Avatar name={member.invited_email || 'Pending'} size="sm" />
                  <div>
                    <p className="text-sm text-gray-600">{member.invited_email}</p>
                    <Badge variant="warning">Pending</Badge>
                  </div>
                </div>
                {canManage && (
                  <button onClick={() => removeMutation.mutate(member.id)} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
