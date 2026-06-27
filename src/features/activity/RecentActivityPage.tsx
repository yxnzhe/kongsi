import { useQuery } from '@tanstack/react-query'
import { Clock } from 'lucide-react'
import { Card, Avatar, EmptyState, ListSkeleton } from '@/components/ui'
import { groupService } from '@/services'
import { formatRelativeTime } from '@/lib/utils'
import type { ActivityLog } from '@/types'

export function RecentActivityPage() {
  const { data: groups = [] } = useQuery({
    queryKey: ['groups'],
    queryFn: groupService.getGroups,
  })

  const { data: allActivities = [], isLoading } = useQuery({
    queryKey: ['all-activity-logs', groups.map((g) => g.id)],
    queryFn: async () => {
      const activities: (ActivityLog & { group_name: string })[] = []
      for (const group of groups) {
        const logs = await groupService.getActivityLogs(group.id)
        activities.push(...logs.map((l) => ({ ...l, group_name: group.name })))
      }
      return activities.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 50)
    },
    enabled: groups.length > 0,
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold text-gray-900">Recent Activity</h1>
        <ListSkeleton />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Recent Activity</h1>

      {allActivities.length === 0 ? (
        <Card>
          <EmptyState icon={Clock} title="No recent activity" description="Activity from your groups will appear here." />
        </Card>
      ) : (
        <Card padding="none">
          <ul className="divide-y divide-gray-100">
            {allActivities.map((activity) => (
              <li key={activity.id} className="flex items-start gap-3 px-6 py-3">
                <Avatar name={activity.profile?.full_name || 'Unknown'} src={activity.profile?.avatar_url} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-gray-900">
                    <span className="font-medium">{activity.profile?.full_name}</span>{' '}
                    <span className="text-gray-600">{activity.action}</span>
                  </p>
                  <p className="text-xs text-gray-400">
                    {(activity as ActivityLog & { group_name: string }).group_name} &middot; {formatRelativeTime(activity.created_at)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
