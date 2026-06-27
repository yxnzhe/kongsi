export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type SplitMethod = 'equal' | 'custom' | 'percentage' | 'shares'
export type SettlementMethod = 'cash' | 'bank_transfer' | 'duitnow' | 'tng_ewallet' | 'other'
export type SettlementStatus = 'pending' | 'confirmed' | 'rejected'
export type MemberRole = 'owner' | 'admin' | 'member'
export type InvitationStatus = 'pending' | 'accepted' | 'declined'
export type NotificationType = 'group_invite' | 'expense_created' | 'expense_edited' | 'settlement_recorded' | 'comment_added' | 'invitation_accepted'

export interface Profile {
  id: string
  email: string
  full_name: string
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface Group {
  id: string
  name: string
  description: string | null
  avatar_url: string | null
  currency: string
  invite_token: string | null
  created_by: string
  created_at: string
  updated_at: string
}

export interface GroupMember {
  id: string
  group_id: string
  user_id: string
  role: MemberRole
  invitation_status: InvitationStatus
  invited_by: string | null
  invited_email: string | null
  joined_at: string | null
  created_at: string
  updated_at: string
  // Joined fields
  profile?: Profile
}

export interface Category {
  id: string
  name: string
  icon: string | null
  is_default: boolean
  created_by: string | null
  group_id: string | null
  created_at: string
  updated_at: string
}

export interface Expense {
  id: string
  group_id: string
  title: string
  description: string | null
  amount: number
  currency: string
  category_id: string | null
  expense_date: string
  paid_by: string
  split_method: SplitMethod
  receipt_url: string | null
  notes: string | null
  created_by: string
  created_at: string
  updated_at: string
  // Joined fields
  category?: Category
  paid_by_profile?: Profile
  splits?: ExpenseSplit[]
}

export interface ExpenseSplit {
  id: string
  expense_id: string
  user_id: string
  amount: number
  percentage: number | null
  shares: number | null
  created_at: string
  updated_at: string
  // Joined fields
  profile?: Profile
}

export interface Payment {
  id: string
  group_id: string
  paid_by: string
  paid_to: string
  amount: number
  currency: string
  method: SettlementMethod
  reference_number: string | null
  notes: string | null
  status: SettlementStatus
  payment_date: string
  created_at: string
  updated_at: string
  // Joined fields
  paid_by_profile?: Profile
  paid_to_profile?: Profile
}

export interface ExpenseComment {
  id: string
  expense_id: string
  user_id: string
  content: string
  created_at: string
  updated_at: string
  // Joined fields
  profile?: Profile
}

export interface ActivityLog {
  id: string
  group_id: string
  user_id: string
  action: string
  entity_type: string
  entity_id: string | null
  metadata: Json
  created_at: string
  // Joined fields
  profile?: Profile
}

export interface Notification {
  id: string
  user_id: string
  type: NotificationType
  title: string
  message: string
  data: Json
  read: boolean
  created_at: string
}

// Form types for creating/updating
export interface CreateGroupInput {
  name: string
  description?: string
  currency: string
}

export interface CreateExpenseInput {
  group_id: string
  title: string
  description?: string
  amount: number
  currency: string
  category_id?: string
  expense_date: string
  paid_by: string
  split_method: SplitMethod
  notes?: string
  splits: CreateExpenseSplitInput[]
}

export interface CreateExpenseSplitInput {
  user_id: string
  amount: number
  percentage?: number
  shares?: number
}

export interface CreatePaymentInput {
  group_id: string
  paid_to: string
  amount: number
  currency: string
  method: SettlementMethod
  reference_number?: string
  notes?: string
  payment_date: string
}
