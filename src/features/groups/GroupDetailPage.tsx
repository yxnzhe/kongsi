import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Settings, Trash2, LogOut, Edit, UserPlus, ArrowLeft, Link2, Copy, Check, RefreshCw, X } from 'lucide-react'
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
  const [inviteTab, setInviteTab] = useState<'link' | 'email'>('link')
  const [inviteEmail, setInviteEmail] = useState('')
  const [copied, setCopied] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')

  const { data: group, isLoading: groupLoading } = useQuery({
    queryKey: ['group', groupId],
    queryFn: () => groupService.getGroup(groupId!),
    enabled: !!groupId,
  })

  const { data: members = [], error: membersError } = useQuery({
    queryKey: ['group-members', groupId],
    queryFn: () => groupService.getMembers(groupId!),
    enabled: !!groupId,
  })

  if (membersError) console.error('Members query error:', membersError)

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

  const generateLinkMutation = useMutation({
    mutationFn: () => groupService.generateInviteLink(groupId!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['group', groupId] }),
  })

  const revokeLinkMutation = useMutation({
    mutationFn: () => groupService.revokeInviteLink(groupId!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['group', groupId] }),
  })

  const inviteLink = group?.invite_token
    ? `${window.location.origin}/invite/${group.invite_token}`
    : null

  const copyLink = async () => {
    if (!inviteLink) return
    await navigator.clipboard.writeText(inviteLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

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
      <Modal isOpen={showInvite} onClose={() => setShowInvite(false)} title="Invite to Group">
        {/* Tab switcher */}
        <div className="mb-5 flex rounded-lg border border-gray-200 p-1 text-sm">
          <button
            className={`flex-1 rounded-md py-1.5 font-medium transition-colors ${inviteTab === 'link' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => setInviteTab('link')}
          >
            <Link2 className="mr-1.5 inline h-3.5 w-3.5" />
            Invite Link
          </button>
          <button
            className={`flex-1 rounded-md py-1.5 font-medium transition-colors ${inviteTab === 'email' ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-700'}`}
            onClick={() => setInviteTab('email')}
          >
            <UserPlus className="mr-1.5 inline h-3.5 w-3.5" />
            Email Invite
          </button>
        </div>

        {inviteTab === 'link' ? (
          <div className="space-y-4">
            <p className="text-sm text-gray-500">
              Anyone with this link can register and join the group directly.
            </p>
            {inviteLink ? (
              <>
                <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
                  <span className="flex-1 truncate text-sm text-gray-700">{inviteLink}</span>
                  <button
                    onClick={copyLink}
                    className="shrink-0 rounded-md p-1.5 text-gray-400 hover:bg-gray-200 hover:text-gray-600"
                    title="Copy link"
                  >
                    {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={copyLink}>
                    {copied ? <><Check className="mr-1.5 h-4 w-4" />Copied!</> : <><Copy className="mr-1.5 h-4 w-4" />Copy Link</>}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => generateLinkMutation.mutate()}
                    isLoading={generateLinkMutation.isPending}
                    title="Generate new link (invalidates current)"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => revokeLinkMutation.mutate()}
                    isLoading={revokeLinkMutation.isPending}
                    title="Revoke link"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-gray-400">
                  Use the refresh button to generate a new link and invalidate the current one.
                </p>
              </>
            ) : (
              <Button
                className="w-full"
                onClick={() => generateLinkMutation.mutate()}
                isLoading={generateLinkMutation.isPending}
              >
                <Link2 className="mr-1.5 h-4 w-4" />
                Generate Invite Link
              </Button>
            )}
          </div>
        ) : (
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
        )}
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
