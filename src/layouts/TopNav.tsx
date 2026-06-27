import { useNavigate } from 'react-router-dom'
import { Menu, Search, Bell, LogOut, User } from 'lucide-react'
import { Avatar, DropdownMenu, DropdownItem } from '@/components/ui'
import { useAuthStore, useUIStore } from '@/stores'
import { authService } from '@/services'
import { useQuery } from '@tanstack/react-query'
import { notificationService } from '@/services'

export function TopNav() {
  const navigate = useNavigate()
  const { profile, user } = useAuthStore()
  const { toggleSidebar, setSearchOpen } = useUIStore()

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => notificationService.getUnreadCount(user!.id),
    enabled: !!user,
    refetchInterval: 30000,
  })

  const handleSignOut = async () => {
    await authService.signOut()
    navigate('/sign-in', { replace: true })
  }

  return (
    <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebar}
          className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          onClick={() => setSearchOpen(true)}
          className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500 hover:bg-gray-100 transition-colors"
        >
          <Search className="h-4 w-4" />
          <span className="hidden sm:inline">Search...</span>
          <kbd className="hidden rounded bg-gray-200 px-1.5 py-0.5 text-xs text-gray-500 sm:inline">/</kbd>
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => navigate('/notifications')}
          className="relative rounded-lg p-2 text-gray-600 hover:bg-gray-100"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-medium text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <DropdownMenu
          trigger={
            <button className="flex items-center gap-2 rounded-lg p-1 hover:bg-gray-100">
              <Avatar
                name={profile?.full_name || 'User'}
                src={profile?.avatar_url}
                size="sm"
              />
            </button>
          }
        >
          <div className="border-b border-gray-100 px-3 py-2">
            <p className="text-sm font-medium text-gray-900">{profile?.full_name}</p>
            <p className="text-xs text-gray-500">{profile?.email}</p>
          </div>
          <DropdownItem onClick={() => navigate('/settings')}>
            <User className="mr-2 h-4 w-4" />
            Settings
          </DropdownItem>
          <DropdownItem onClick={handleSignOut} variant="danger">
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </DropdownItem>
        </DropdownMenu>
      </div>
    </header>
  )
}
