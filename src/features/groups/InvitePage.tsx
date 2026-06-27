import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Users, Loader2, CheckCircle } from 'lucide-react'
import { groupService } from '@/services'
import { useAuthStore } from '@/stores'
import { Button, Avatar } from '@/components/ui'
import type { Group } from '@/types'

export function InvitePage() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const { user, isLoading: authLoading } = useAuthStore()

  const [group, setGroup] = useState<Group | null>(null)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState('')

  // Look up the group by token
  useEffect(() => {
    if (!token) return
    groupService.getGroupByInviteToken(token).then((g) => {
      setGroup(g)
      setLoading(false)
    })
  }, [token])

  // If user is logged in and we have the group, auto-trigger join
  const handleJoin = async () => {
    if (!user || !group) return
    setJoining(true)
    try {
      await groupService.joinViaInviteToken(group.id, user.id)
      setJoined(true)
      setTimeout(() => navigate(`/groups/${group.id}`, { replace: true }), 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join group')
      setJoining(false)
    }
  }

  if (loading || authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    )
  }

  if (!group) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="text-center">
          <p className="text-5xl font-bold text-gray-200">404</p>
          <h1 className="mt-4 text-lg font-semibold text-gray-900">Invite link not found</h1>
          <p className="mt-2 text-sm text-gray-500">
            This invite link is invalid or has been revoked.
          </p>
          <Link to="/" className="mt-6 inline-block text-sm font-medium text-gray-900 hover:underline">
            Go home
          </Link>
        </div>
      </div>
    )
  }

  if (joined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="text-center">
          <CheckCircle className="mx-auto h-12 w-12 text-green-500" />
          <h1 className="mt-4 text-lg font-semibold text-gray-900">You joined {group.name}!</h1>
          <p className="mt-2 text-sm text-gray-500">Redirecting you to the group...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm">
        {/* Group card */}
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <Avatar name={group.name} src={group.avatar_url} size="xl" className="mx-auto" />
          <h1 className="mt-4 text-xl font-semibold text-gray-900">{group.name}</h1>
          {group.description && (
            <p className="mt-1 text-sm text-gray-500">{group.description}</p>
          )}
          <div className="mt-2 flex items-center justify-center gap-1 text-xs text-gray-400">
            <Users className="h-3.5 w-3.5" />
            <span>{group.currency}</span>
          </div>

          <p className="mt-6 text-sm text-gray-600">
            You've been invited to join this group.
          </p>

          {error && (
            <div className="mt-3 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>
          )}

          {user ? (
            // Logged in — show join button
            <Button className="mt-4 w-full" onClick={handleJoin} isLoading={joining}>
              Join Group
            </Button>
          ) : (
            // Not logged in — redirect to sign-up/sign-in preserving the invite URL
            <div className="mt-4 space-y-2">
              <Link
                to={`/sign-up?redirect=/invite/${token}`}
                className="block w-full rounded-lg bg-gray-900 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-gray-800"
              >
                Create account &amp; Join
              </Link>
              <Link
                to={`/sign-in?redirect=/invite/${token}`}
                className="block w-full rounded-lg border border-gray-300 px-4 py-2.5 text-center text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Sign in &amp; Join
              </Link>
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-gray-400">
          Kongsi — Group Expense Sharing
        </p>
      </div>
    </div>
  )
}
