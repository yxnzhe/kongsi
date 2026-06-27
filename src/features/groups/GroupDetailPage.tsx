import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Settings, Trash2, LogOut, Edit, UserPlus, ArrowLeft } from 'lucide-react'
import { Avatar, Tabs, Button, Modal, Input, DropdownMenu, DropdownItem, EmptyState, ListSkeleton } from '@/components/ui'
import { groupService } from '@/services'
import { useAuthStore } from '@/stores'

import { ExpensesList } from './ExpensesList'
import { MembersList } from './MembersList'
import { SettlementsList } from './SettlementsList'
import { ActivityFeed } from './ActivityFeed'


export function GroupDetailPage() {
  const { groupId } = useParams<{ groupId: string }>()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState('expenses')
  const [showInvite, setShowInvite] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [showEdit, setShowEdit] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')

  const { data: group, isLoading: groupLoading } = useQuery({
    queryKey: ['group', groupId],
    queryFn: () => groupService.getGroup(groupId!),
    enabled: !!groupId,
  })

  const { data: members = [] } = useQuery({
    queryKey: ['group-members', groupId],
    queryFn: () => groupService.getMembers(groupId!),
    enabled: !!groupId,
  })

  const inviteMutation = useMutation({
    mutationFn: () => groupService.inviteMember(groupId!, inviteEmail, user!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-members', groupId] })
      setShowInvite(false)
      setInviteEmail('')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => groupService.deleteGroup(groupId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      navigate('/groups', { replace: true })
    },
  })

  const leaveMutation = useMutation({
    mutationFn: () => groupService.leaveGroup(groupId!, user!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      navigate('/groups', { replace: true })
    },
  })

  const updateMutation = useMutation({
    mutationFn: () => groupService.updateGroup(groupId!, { name: editName, description: editDescription || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', groupId] })
      setShowEdit(false)
    },
  })

  const isOwner = members.find((m) => m.user_id === user?.id)?.role === 'owner'
  const isAdmin = members.find((m) => m.user_id === user?.id)?.role === 'admin'
  const canManage = isOwner || isAdmin

  const tabs = [
    { id: 'expenses', label: 'Expenses' },
    { id: 'members', label: 'Members', count: members.filter((m) => m.invitation_status === 'accepted').length },
    { id: 'settlements', label: 'Settlements' },
    { id: 'activity', label: 'Activity' },
  ]

  if (groupLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
        <ListSkeleton />
      </div>
    )
  }

  if (!group) {
    return <EmptyState icon={Settings} title="Group not found" description="This group doesn't exist or you don't have access." />
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Link to="/groups" className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <Avatar name={group.name} src={group.avatar_url} size="lg" />
          <div>
            <h1 className="text-xl font-semibold text-gray-900">{group.name}</h1>
            {group.description && <p className="text-sm text-gray-500">{group.description}</p>}
            <p className="text-xs text-gray-400">{group.currency}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowInvite(true)}>
            <UserPlus className="mr-1.5 h-4 w-4" />
            Invite
          </Button>
          <DropdownMenu
            trigger={
              <button className="rounded-lg p-2 text-gray-600 hover:bg-gray-100">
                <Settings className="h-5 w-5" />
              </button>
            }
          >
            {canManage && (
              <DropdownItem onClick={() => { setEditName(group.name); setEditDescription(group.description || ''); setShowEdit(true) }}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Group
              </DropdownItem>
            )}
            {!isOwner && (
              <DropdownItem onClick={() => leaveMutation.mutate()} variant="danger">
                <LogOut className="mr-2 h-4 w-4" />
                Leave Group
              </DropdownItem>
            )}
            {isOwner && (
              <DropdownItem onClick={() => { if (confirm('Are you sure you want to delete this group?')) deleteMutation.mutate() }} variant="danger">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Group
              </DropdownItem>
            )}
          </DropdownMenu>
        </div>
      </div>

      {/* Tabs */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab Content */}
      {activeTab === 'expenses' && <ExpensesList groupId={groupId!} group={group} members={members} />}
      {activeTab === 'members' && <MembersList groupId={groupId!} members={members} canManage={canManage} />}
      {activeTab === 'settlements' && <SettlementsList groupId={groupId!} group={group} members={members} />}
      {activeTab === 'activity' && <ActivityFeed groupId={groupId!} />}

      {/* Invite Modal */}
      <Modal isOpen={showInvite} onClose={() => setShowInvite(false)} title="Invite Member">
        <form onSubmit={(e) => { e.preventDefault(); inviteMutation.mutate() }} className="space-y-4">
          <Input
            id="invite-email"
            label="Email Address"
            type="email"
            placeholder="colleague@example.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
          />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setShowInvite(false)}>Cancel</Button>
            <Button type="submit" isLoading={inviteMutation.isPending} disabled={!inviteEmail}>Send Invite</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={showEdit} onClose={() => setShowEdit(false)} title="Edit Group">
        <form onSubmit={(e) => { e.preventDefault(); updateMutation.mutate() }} className="space-y-4">
          <Input id="edit-name" label="Group Name" value={editName} onChange={(e) => setEditName(e.target.value)} />
          <Input id="edit-desc" label="Description" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setShowEdit(false)}>Cancel</Button>
            <Button type="submit" isLoading={updateMutation.isPending}>Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
