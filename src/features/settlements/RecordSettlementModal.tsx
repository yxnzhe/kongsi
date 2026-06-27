import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod/v4'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button, Input, Select, TextArea, Modal } from '@/components/ui'
import { settlementService } from '@/services'
import { useAuthStore } from '@/stores'
import type { Group, GroupMember } from '@/types'

interface RecordSettlementModalProps {
  isOpen: boolean
  onClose: () => void
  groupId: string
  group: Group
  members: GroupMember[]
}

const settlementSchema = z.object({
  paid_to: z.string().min(1, 'Select recipient'),
  amount: z.number().positive('Amount must be positive'),
  method: z.enum(['cash', 'bank_transfer', 'duitnow', 'tng_ewallet', 'other']),
  reference_number: z.string().optional(),
  notes: z.string().optional(),
  payment_date: z.string().min(1, 'Date is required'),
})

type SettlementFormData = z.infer<typeof settlementSchema>

const methodOptions = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'duitnow', label: 'DuitNow' },
  { value: 'tng_ewallet', label: "Touch 'n Go eWallet" },
  { value: 'other', label: 'Other' },
]

export function RecordSettlementModal({ isOpen, onClose, groupId, group, members }: RecordSettlementModalProps) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()

  const acceptedMembers = members
    .filter((m) => m.invitation_status === 'accepted' && m.user_id && m.user_id !== user?.id)

  const memberOptions = acceptedMembers.map((m) => ({
    value: m.user_id!,
    label: m.profile?.full_name || m.user_id!,
  }))

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<SettlementFormData>({
    resolver: zodResolver(settlementSchema),
    defaultValues: {
      method: 'cash',
      payment_date: new Date().toISOString().split('T')[0],
    },
  })

  const createMutation = useMutation({
    mutationFn: (data: SettlementFormData) =>
      settlementService.createPayment({
        group_id: groupId,
        paid_to: data.paid_to,
        amount: data.amount,
        currency: group.currency,
        method: data.method,
        reference_number: data.reference_number,
        notes: data.notes,
        payment_date: data.payment_date,
      }, user!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments', groupId] })
      queryClient.invalidateQueries({ queryKey: ['group-balances', groupId] })
      onClose()
      reset()
    },
  })

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Settlement">
      <form onSubmit={handleSubmit((data: SettlementFormData) => createMutation.mutateAsync(data))} className="space-y-4">
        <Select id="paid_to" label="Paid To" options={memberOptions} placeholder="Select member" error={errors.paid_to?.message} {...register('paid_to')} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input id="amount" label="Amount" type="number" step="0.01" placeholder="0.00" prefix={group.currency} error={errors.amount?.message} {...register('amount', { valueAsNumber: true })} />
          <Select id="method" label="Method" options={methodOptions} error={errors.method?.message} {...register('method')} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input id="payment_date" label="Date" type="date" error={errors.payment_date?.message} {...register('payment_date')} />
          <Input id="reference_number" label="Reference Number" placeholder="Optional" {...register('reference_number')} />
        </div>

        <TextArea id="notes" label="Notes" placeholder="Optional notes" rows={2} {...register('notes')} />

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" isLoading={isSubmitting || createMutation.isPending}>Record</Button>
        </div>
      </form>
    </Modal>
  )
}
