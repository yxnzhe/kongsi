import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod/v4'
import { useMutation } from '@tanstack/react-query'
import { Camera, Shield, Trash2 } from 'lucide-react'
import { Button, Input, Card, Avatar, Modal } from '@/components/ui'
import { authService } from '@/services'
import { useAuthStore } from '@/stores'
import { useNavigate } from 'react-router-dom'

const profileSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters'),
})

const passwordSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

type ProfileForm = z.infer<typeof profileSchema>
type PasswordForm = z.infer<typeof passwordSchema>

export function SettingsPage() {
  const { profile, setProfile, user } = useAuthStore()
  const navigate = useNavigate()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [profileSuccess, setProfileSuccess] = useState(false)
  const [passwordSuccess, setPasswordSuccess] = useState(false)

  // Profile form
  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: profile?.full_name || '' },
  })

  const updateProfileMutation = useMutation({
    mutationFn: (data: ProfileForm) => authService.updateProfile(user!.id, data),
    onSuccess: (data) => {
      setProfile(data)
      setProfileSuccess(true)
      setTimeout(() => setProfileSuccess(false), 3000)
    },
  })

  // Password form
  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  })

  const changePasswordMutation = useMutation({
    mutationFn: (data: PasswordForm) => authService.changePassword(data.password),
    onSuccess: () => {
      passwordForm.reset()
      setPasswordSuccess(true)
      setTimeout(() => setPasswordSuccess(false), 3000)
    },
  })

  // Avatar upload
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    try {
      const url = await authService.uploadAvatar(user.id, file)
      const updated = await authService.updateProfile(user.id, { avatar_url: url })
      setProfile(updated)
    } catch (err) {
      console.error('Failed to upload avatar:', err)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">Settings</h1>

      {/* Profile */}
      <Card>
        <h2 className="mb-4 text-base font-semibold text-gray-900">Profile</h2>

        <div className="mb-6 flex items-center gap-4">
          <div className="relative">
            <Avatar name={profile?.full_name || 'User'} src={profile?.avatar_url} size="xl" />
            <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-gray-900 text-white hover:bg-gray-800">
              <Camera className="h-4 w-4" />
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            </label>
          </div>
          <div>
            <p className="font-medium text-gray-900">{profile?.full_name}</p>
            <p className="text-sm text-gray-500">{profile?.email}</p>
          </div>
        </div>

        <form onSubmit={profileForm.handleSubmit((data) => updateProfileMutation.mutateAsync(data))} className="space-y-4">
          <Input
            id="full_name"
            label="Full Name"
            error={profileForm.formState.errors.full_name?.message}
            {...profileForm.register('full_name')}
          />
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" isLoading={updateProfileMutation.isPending}>
              Save Changes
            </Button>
            {profileSuccess && <span className="text-sm text-green-600">Profile updated!</span>}
          </div>
        </form>
      </Card>

      {/* Change Password */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <Shield className="h-5 w-5 text-gray-600" />
          <h2 className="text-base font-semibold text-gray-900">Change Password</h2>
        </div>

        <form onSubmit={passwordForm.handleSubmit((data) => changePasswordMutation.mutateAsync(data))} className="space-y-4">
          <Input
            id="new-password"
            label="New Password"
            type="password"
            placeholder="At least 8 characters"
            error={passwordForm.formState.errors.password?.message}
            {...passwordForm.register('password')}
          />
          <Input
            id="confirm-password"
            label="Confirm Password"
            type="password"
            placeholder="Confirm your password"
            error={passwordForm.formState.errors.confirmPassword?.message}
            {...passwordForm.register('confirmPassword')}
          />
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" isLoading={changePasswordMutation.isPending}>
              Update Password
            </Button>
            {passwordSuccess && <span className="text-sm text-green-600">Password updated!</span>}
          </div>
        </form>
      </Card>

      {/* Delete Account */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-red-600">Delete Account</h2>
            <p className="text-sm text-gray-500">Permanently delete your account and all associated data.</p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setShowDeleteConfirm(true)}>
            <Trash2 className="mr-1.5 h-4 w-4" />
            Delete
          </Button>
        </div>
      </Card>

      <Modal isOpen={showDeleteConfirm} onClose={() => setShowDeleteConfirm(false)} title="Delete Account">
        <p className="text-sm text-gray-600 mb-4">
          Are you sure you want to delete your account? This action cannot be undone. All your data will be permanently removed.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Cancel</Button>
          <Button variant="danger" onClick={async () => {
            if (user) {
              await authService.deleteAccount(user.id)
              await authService.signOut()
              navigate('/sign-in', { replace: true })
            }
          }}>
            Delete My Account
          </Button>
        </div>
      </Modal>
    </div>
  )
}
