import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod/v4'
import { Plus, Users } from 'lucide-react'
import { Button, Input, TextArea, Select, Card, Modal, Avatar, EmptyState, CardSkeleton } from '@/components/ui'
import { groupService } from '@/services'
import { useAuthStore } from '@/stores'
import { formatRelativeTime } from '@/lib/utils'

const createGroupSchema = z.object({
  name: z.string().min(1, 'Group name is required'),
  description: z.string().optional(),
  currency: z.string().min(1, 'Currency is required'),
})

type CreateGroupForm = z.infer<typeof createGroupSchema>

const currencyOptions = [
  { value: 'MYR', label: 'MYR - Malaysian Ringgit' },
  { value: 'SGD', label: 'SGD - Singapore Dollar' },
  { value: 'USD', label: 'USD - US Dollar' },
  { value: 'EUR', label: 'EUR - Euro' },
  { value: 'GBP', label: 'GBP - British Pound' },
  { value: 'THB', label: 'THB - Thai Baht' },
  { value: 'JPY', label: 'JPY - Japanese Yen' },
  { value: 'IDR', label: 'IDR - Indonesian Rupiah' },
]

export function GroupsListPage() {
  const [showCreate, setShowCreate] = useState(false)
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

  const { data: groups = [], isLoading } = useQuery({
    queryKey: ['groups'],
    queryFn: groupService.getGroups,
  })

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<CreateGroupForm>({
    resolver: zodResolver(createGroupSchema),
    defaultValues: { currency: 'MYR' },
  })

  const createMutation = useMutation({
    mutationFn: (data: CreateGroupForm) => groupService.createGroup(data, user!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] })
      setShowCreate(false)
      reset()
    },
  })

  const onSubmit = (data: CreateGroupForm) => createMutation.mutateAsync(data)

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-gray-900">My Groups</h1>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">My Groups</h1>
        <Button onClick={() => setShowCreate(true)} size="sm">
          <Plus className="mr-1.5 h-4 w-4" />
          Create Group
        </Button>
      </div>

      {groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="No groups yet"
            description="Create your first group to start sharing expenses with others."
            action={
              <Button onClick={() => setShowCreate(true)} size="sm">
                <Plus className="mr-1.5 h-4 w-4" />
                Create Group
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <Link key={group.id} to={`/groups/${group.id}`}>
              <Card className="transition-shadow hover:shadow-md cursor-pointer h-full">
                <div className="flex items-start gap-3">
                  <Avatar name={group.name} src={group.avatar_url} />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-medium text-gray-900">{group.name}</h3>
                    <p className="text-xs text-gray-500">{group.currency}</p>
                  </div>
                </div>
                {group.description && (
                  <p className="mt-3 text-sm text-gray-600 line-clamp-2">{group.description}</p>
                )}
                <p className="mt-3 text-xs text-gray-400">{formatRelativeTime(group.created_at)}</p>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Modal isOpen={showCreate} onClose={() => { setShowCreate(false); reset() }} title="Create Group">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input id="name" label="Group Name" placeholder="e.g. Japan Trip" error={errors.name?.message} {...register('name')} />
          <TextArea id="description" label="Description" placeholder="Optional description" error={errors.description?.message} {...register('description')} />
          <Select id="currency" label="Currency" options={currencyOptions} error={errors.currency?.message} {...register('currency')} />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => { setShowCreate(false); reset() }}>Cancel</Button>
            <Button type="submit" isLoading={isSubmitting || createMutation.isPending}>Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
