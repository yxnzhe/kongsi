import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Bell, Users, Receipt, MessageSquare, Banknote, CheckCheck } from 'lucide-react'
import { Button, Card, Badge, EmptyState, ListSkeleton } from '@/components/ui'
import { notificationService } from '@/services'
import { useAuthStore } from '@/stores'
import { formatRelativeTime, cn } from '@/lib/utils'
import type { NotificationType } from '@/types'

const typeIcons: Record<NotificationType, typeof Bell> = {
  group_invite: Users,
  expense_created: Receipt,
  expense_edited: Receipt,
  settlement_recorded: Banknote,
  comment_added: MessageSquare,
  invitation_accepted: Users,
}

export function NotificationsPage() {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => notificationService.getNotifications(user!.id),
    enabled: !!user,
  })

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationService.markAllAsRead(user!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold text-gray-900">Notifications</h1>
        <ListSkeleton />
      </div>
    )
  }

  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold text-gray-900">Notifications</h1>
          {unreadCount > 0 && <Badge variant="info">{unreadCount} unread</Badge>}
        </div>
        {unreadCount > 0 && (
          <Button size="sm" variant="outline" onClick={() => markAllReadMutation.mutate()}>
            <CheckCheck className="mr-1.5 h-4 w-4" />
            Mark all read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <Card>
          <EmptyState icon={Bell} title="No notifications" description="You're all caught up!" />
        </Card>
      ) : (
        <Card padding="none">
          <ul className="divide-y divide-gray-100">
            {notifications.map((notification) => {
              const Icon = typeIcons[notification.type as NotificationType] || Bell
              return (
                <li
                  key={notification.id}
                  onClick={() => !notification.read && markReadMutation.mutate(notification.id)}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 px-6 py-4 transition-colors hover:bg-gray-50',
                    !notification.read && 'bg-blue-50/50'
                  )}
                >
                  <div className={cn('mt-0.5 flex h-8 w-8 items-center justify-center rounded-full', !notification.read ? 'bg-blue-100' : 'bg-gray-100')}>
                    <Icon className={cn('h-4 w-4', !notification.read ? 'text-blue-600' : 'text-gray-500')} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-sm', !notification.read ? 'font-medium text-gray-900' : 'text-gray-700')}>{notification.title}</p>
                    <p className="text-sm text-gray-500">{notification.message}</p>
                    <p className="mt-1 text-xs text-gray-400">{formatRelativeTime(notification.created_at)}</p>
                  </div>
                  {!notification.read && (
                    <div className="mt-2 h-2 w-2 flex-shrink-0 rounded-full bg-blue-500" />
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}
