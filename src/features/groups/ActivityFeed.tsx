import { useQuery } from '@tanstack/react-query'
import { Clock } from 'lucide-react'
import { Card, Avatar, EmptyState, ListSkeleton } from '@/components/ui'
import { groupService } from '@/services'
import { formatRelativeTime } from '@/lib/utils'

interface ActivityFeedProps {
  groupId: string
}

export function ActivityFeed({ groupId }: ActivityFeedProps) {
  const { data: activities = [], isLoading } = useQuery({
    queryKey: ['activity-logs', groupId],
    queryFn: () => groupService.getActivityLogs(groupId),
  })

  if (isLoading) return <ListSkeleton />

  if (activities.length === 0) {
    return <EmptyState icon={Clock} title="No activity yet" description="Activity will appear here as members interact with the group." />
  }

  return (
    <Card padding="none">
      <ul className="divide-y divide-gray-100">
        {activities.map((activity) => (
          <li key={activity.id} className="flex items-start gap-3 px-6 py-3">
            <Avatar name={activity.profile?.full_name || 'Unknown'} src={activity.profile?.avatar_url} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-gray-900">
                <span className="font-medium">{activity.profile?.full_name}</span>{' '}
                <span className="text-gray-600">{activity.action}</span>
              </p>
              <p className="text-xs text-gray-400">{formatRelativeTime(activity.created_at)}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
