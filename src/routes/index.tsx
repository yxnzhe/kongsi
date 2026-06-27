import { lazy, Suspense } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AuthGuard, AppLayout } from '@/layouts'
import { Loader2 } from 'lucide-react'

// Lazy load pages for code splitting
const SignInPage = lazy(() => import('@/features/auth/SignInPage').then((m) => ({ default: m.SignInPage })))
const SignUpPage = lazy(() => import('@/features/auth/SignUpPage').then((m) => ({ default: m.SignUpPage })))
const ForgotPasswordPage = lazy(() => import('@/features/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('@/features/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })))
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const GroupsListPage = lazy(() => import('@/features/groups/GroupsListPage').then((m) => ({ default: m.GroupsListPage })))
const GroupDetailPage = lazy(() => import('@/features/groups/GroupDetailPage').then((m) => ({ default: m.GroupDetailPage })))
const RecentActivityPage = lazy(() => import('@/features/activity/RecentActivityPage').then((m) => ({ default: m.RecentActivityPage })))
const NotificationsPage = lazy(() => import('@/features/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const InvitePage = lazy(() => import('@/features/groups/InvitePage').then((m) => ({ default: m.InvitePage })))
const NotFoundPage = lazy(() => import('@/components/NotFoundPage').then((m) => ({ default: m.NotFoundPage })))

function PageLoader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
    </div>
  )
}

function withSuspense(Component: React.LazyExoticComponent<React.ComponentType>) {
  return (
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  )
}

export const router = createBrowserRouter([
  // Auth routes (no guard)
  { path: '/sign-in', element: withSuspense(SignInPage) },
  { path: '/sign-up', element: withSuspense(SignUpPage) },
  { path: '/forgot-password', element: withSuspense(ForgotPasswordPage) },
  { path: '/reset-password', element: withSuspense(ResetPasswordPage) },
  { path: '/invite/:token', element: withSuspense(InvitePage) },

  // Protected routes
  {
    element: <AuthGuard />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: withSuspense(DashboardPage) },
          { path: '/groups', element: withSuspense(GroupsListPage) },
          { path: '/groups/:groupId', element: withSuspense(GroupDetailPage) },
          { path: '/activity', element: withSuspense(RecentActivityPage) },
          { path: '/notifications', element: withSuspense(NotificationsPage) },
          { path: '/settings', element: withSuspense(SettingsPage) },
        ],
      },
    ],
  },

  // 404
  { path: '*', element: withSuspense(NotFoundPage) },
])
