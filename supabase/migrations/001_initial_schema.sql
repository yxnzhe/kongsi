-- ============================================================
-- Kongsi — Initial Schema
-- Safe to run multiple times (idempotent)
-- ============================================================

-- Drop existing triggers and functions first to avoid conflicts
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
DROP TRIGGER IF EXISTS update_groups_updated_at ON groups;
DROP TRIGGER IF EXISTS update_group_members_updated_at ON group_members;
DROP TRIGGER IF EXISTS update_categories_updated_at ON categories;
DROP TRIGGER IF EXISTS update_expenses_updated_at ON expenses;
DROP TRIGGER IF EXISTS update_expense_splits_updated_at ON expense_splits;
DROP TRIGGER IF EXISTS update_payments_updated_at ON payments;
DROP TRIGGER IF EXISTS update_expense_comments_updated_at ON expense_comments;
DROP FUNCTION IF EXISTS handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;
DROP FUNCTION IF EXISTS get_user_group_ids() CASCADE;
DROP FUNCTION IF EXISTS get_user_admin_group_ids() CASCADE;
DROP FUNCTION IF EXISTS get_group_by_invite_token(UUID) CASCADE;
DROP FUNCTION IF EXISTS get_visible_profile_ids() CASCADE;
DROP FUNCTION IF EXISTS get_group_members_with_profiles(UUID) CASCADE;
DROP FUNCTION IF EXISTS add_group_creator_as_owner() CASCADE;
DROP TRIGGER IF EXISTS on_group_created ON groups;

-- ============================================================
-- Tables
-- ============================================================

-- Profiles table (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Groups table
CREATE TABLE IF NOT EXISTS groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  avatar_url TEXT,
  currency TEXT DEFAULT 'MYR' NOT NULL,
  invite_token UUID UNIQUE,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Group members table
CREATE TABLE IF NOT EXISTS group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member' NOT NULL CHECK (role IN ('owner', 'admin', 'member')),
  invitation_status TEXT DEFAULT 'pending' NOT NULL CHECK (invitation_status IN ('pending', 'accepted', 'declined')),
  invited_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  invited_email TEXT,
  joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(group_id, user_id)
);

-- Categories table
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  icon TEXT,
  is_default BOOLEAN DEFAULT false NOT NULL,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Insert default categories (skip if already exist)
INSERT INTO categories (name, icon, is_default) VALUES
  ('Food', 'utensils', true),
  ('Transport', 'car', true),
  ('Accommodation', 'hotel', true),
  ('Entertainment', 'music', true),
  ('Shopping', 'shopping-bag', true),
  ('Sports', 'dumbbell', true),
  ('Bills', 'file-text', true),
  ('Travel', 'plane', true),
  ('Others', 'more-horizontal', true)
ON CONFLICT DO NOTHING;

-- Expenses table
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  amount DECIMAL(12, 2) NOT NULL CHECK (amount > 0),
  currency TEXT DEFAULT 'MYR' NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  expense_date DATE DEFAULT CURRENT_DATE NOT NULL,
  paid_by UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  split_method TEXT DEFAULT 'equal' NOT NULL CHECK (split_method IN ('equal', 'custom', 'percentage', 'shares')),
  receipt_url TEXT,
  notes TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Expense splits table
CREATE TABLE IF NOT EXISTS expense_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID REFERENCES expenses(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL(12, 2) NOT NULL CHECK (amount >= 0),
  percentage DECIMAL(5, 2),
  shares INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(expense_id, user_id)
);

-- Payments (settlements) table
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  paid_by UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  paid_to UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  amount DECIMAL(12, 2) NOT NULL CHECK (amount > 0),
  currency TEXT DEFAULT 'MYR' NOT NULL,
  method TEXT DEFAULT 'cash' NOT NULL CHECK (method IN ('cash', 'bank_transfer', 'duitnow', 'tng_ewallet', 'other')),
  reference_number TEXT,
  notes TEXT,
  status TEXT DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'confirmed', 'rejected')),
  payment_date DATE DEFAULT CURRENT_DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Expense comments table
CREATE TABLE IF NOT EXISTS expense_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id UUID REFERENCES expenses(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Activity logs table
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID REFERENCES groups(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('group_invite', 'expense_created', 'expense_edited', 'settlement_recorded', 'comment_added', 'invitation_accepted')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  data JSONB DEFAULT '{}'::jsonb,
  read BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================
-- Functions & Triggers
-- ============================================================

-- Auto-update updated_at column
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_groups_updated_at BEFORE UPDATE ON groups FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_group_members_updated_at BEFORE UPDATE ON group_members FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON expenses FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_expense_splits_updated_at BEFORE UPDATE ON expense_splits FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_expense_comments_updated_at BEFORE UPDATE ON expense_comments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- Helper functions (SECURITY DEFINER bypasses RLS to avoid recursion)
-- ============================================================

CREATE OR REPLACE FUNCTION get_user_group_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT group_id FROM public.group_members
  WHERE user_id = auth.uid() AND invitation_status = 'accepted'
$$;

CREATE OR REPLACE FUNCTION get_user_admin_group_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT group_id FROM public.group_members
  WHERE user_id = auth.uid() AND role IN ('owner', 'admin') AND invitation_status = 'accepted'
$$;

-- Returns all profile IDs that are co-members in any of the current user's groups
CREATE OR REPLACE FUNCTION get_visible_profile_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT DISTINCT gm2.user_id
  FROM public.group_members gm1
  JOIN public.group_members gm2 ON gm1.group_id = gm2.group_id
  WHERE gm1.user_id = auth.uid() AND gm1.invitation_status = 'accepted'
    AND gm2.invitation_status = 'accepted';
$$;

-- Auto-add group creator to group_members on group creation
CREATE OR REPLACE FUNCTION add_group_creator_as_owner()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.group_members (group_id, user_id, role, invitation_status, joined_at)
  VALUES (NEW.id, NEW.created_by, 'owner', 'accepted', NOW())
  ON CONFLICT (group_id, user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_group_created
  AFTER INSERT ON groups
  FOR EACH ROW EXECUTE FUNCTION add_group_creator_as_owner();

-- Returns all group members with profiles (SECURITY DEFINER bypasses RLS complexity)
CREATE OR REPLACE FUNCTION get_group_members_with_profiles(gid UUID)
RETURNS TABLE (
  id UUID, group_id UUID, user_id UUID, role TEXT, invitation_status TEXT,
  invited_by UUID, invited_email TEXT, joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ,
  profile_id UUID, profile_email TEXT, profile_full_name TEXT, profile_avatar_url TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.group_members chk
    WHERE chk.group_id = gid AND chk.user_id = auth.uid() AND chk.invitation_status = 'accepted'
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    gm.id, gm.group_id, gm.user_id, gm.role, gm.invitation_status,
    gm.invited_by, gm.invited_email, gm.joined_at, gm.created_at, gm.updated_at,
    p.id, p.email, p.full_name, p.avatar_url
  FROM public.group_members gm
  LEFT JOIN public.profiles p ON p.id = gm.user_id
  WHERE gm.group_id = gid;
END;
$$;

-- Used by the invite page to look up a group by token without exposing all groups
CREATE OR REPLACE FUNCTION get_group_by_invite_token(token UUID)
RETURNS SETOF groups
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT * FROM public.groups WHERE invite_token = token LIMIT 1;
$$;

-- ============================================================
-- Row Level Security
-- ============================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Drop existing policies before recreating (safe re-run)
DO $$ DECLARE r RECORD;
BEGIN
  FOR r IN SELECT policyname, tablename FROM pg_policies WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', r.policyname, r.tablename);
  END LOOP;
END $$;

-- Profiles policies
CREATE POLICY "profiles_select" ON profiles FOR SELECT USING (
  id = auth.uid() OR
  id IN (SELECT get_visible_profile_ids())
);
CREATE POLICY "profiles_update" ON profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "profiles_insert" ON profiles FOR INSERT WITH CHECK (id = auth.uid());

-- Groups policies
CREATE POLICY "groups_select" ON groups FOR SELECT USING (
  created_by = auth.uid() OR
  id IN (SELECT get_user_group_ids())
);
CREATE POLICY "groups_insert" ON groups FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "groups_update" ON groups FOR UPDATE USING (
  id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND role IN ('owner', 'admin') AND invitation_status = 'accepted')
);
CREATE POLICY "groups_delete" ON groups FOR DELETE USING (
  id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND role = 'owner' AND invitation_status = 'accepted')
);

-- Group members policies (use helper functions to avoid infinite recursion)
CREATE POLICY "group_members_select" ON group_members FOR SELECT USING (
  user_id = auth.uid() OR
  group_id IN (SELECT get_user_group_ids())
);
CREATE POLICY "group_members_insert" ON group_members FOR INSERT WITH CHECK (
  user_id = auth.uid() OR
  group_id IN (SELECT get_user_admin_group_ids())
);
CREATE POLICY "group_members_update" ON group_members FOR UPDATE USING (
  user_id = auth.uid() OR
  group_id IN (SELECT get_user_admin_group_ids())
);
CREATE POLICY "group_members_delete" ON group_members FOR DELETE USING (
  user_id = auth.uid() OR
  group_id IN (SELECT get_user_admin_group_ids())
);

-- Categories policies
CREATE POLICY "categories_select" ON categories FOR SELECT USING (
  is_default = true OR
  group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND invitation_status = 'accepted')
);
CREATE POLICY "categories_insert" ON categories FOR INSERT WITH CHECK (
  created_by = auth.uid() AND
  group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND invitation_status = 'accepted')
);

-- Expenses policies
CREATE POLICY "expenses_select" ON expenses FOR SELECT USING (
  group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND invitation_status = 'accepted')
);
CREATE POLICY "expenses_insert" ON expenses FOR INSERT WITH CHECK (
  group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND invitation_status = 'accepted')
);
CREATE POLICY "expenses_update" ON expenses FOR UPDATE USING (created_by = auth.uid());
CREATE POLICY "expenses_delete" ON expenses FOR DELETE USING (created_by = auth.uid());

-- Expense splits policies
CREATE POLICY "expense_splits_select" ON expense_splits FOR SELECT USING (
  expense_id IN (
    SELECT e.id FROM expenses e
    JOIN group_members gm ON gm.group_id = e.group_id
    WHERE gm.user_id = auth.uid() AND gm.invitation_status = 'accepted'
  )
);
CREATE POLICY "expense_splits_insert" ON expense_splits FOR INSERT WITH CHECK (
  expense_id IN (
    SELECT e.id FROM expenses e
    JOIN group_members gm ON gm.group_id = e.group_id
    WHERE gm.user_id = auth.uid() AND gm.invitation_status = 'accepted'
  )
);
CREATE POLICY "expense_splits_update" ON expense_splits FOR UPDATE USING (
  expense_id IN (SELECT id FROM expenses WHERE created_by = auth.uid())
);
CREATE POLICY "expense_splits_delete" ON expense_splits FOR DELETE USING (
  expense_id IN (SELECT id FROM expenses WHERE created_by = auth.uid())
);

-- Payments policies
CREATE POLICY "payments_select" ON payments FOR SELECT USING (
  group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND invitation_status = 'accepted')
);
CREATE POLICY "payments_insert" ON payments FOR INSERT WITH CHECK (
  paid_by = auth.uid() AND
  group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND invitation_status = 'accepted')
);
CREATE POLICY "payments_update" ON payments FOR UPDATE USING (paid_by = auth.uid() OR paid_to = auth.uid());

-- Expense comments policies
CREATE POLICY "expense_comments_select" ON expense_comments FOR SELECT USING (
  expense_id IN (
    SELECT e.id FROM expenses e
    JOIN group_members gm ON gm.group_id = e.group_id
    WHERE gm.user_id = auth.uid() AND gm.invitation_status = 'accepted'
  )
);
CREATE POLICY "expense_comments_insert" ON expense_comments FOR INSERT WITH CHECK (
  user_id = auth.uid() AND
  expense_id IN (
    SELECT e.id FROM expenses e
    JOIN group_members gm ON gm.group_id = e.group_id
    WHERE gm.user_id = auth.uid() AND gm.invitation_status = 'accepted'
  )
);
CREATE POLICY "expense_comments_update" ON expense_comments FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "expense_comments_delete" ON expense_comments FOR DELETE USING (user_id = auth.uid());

-- Activity logs policies
CREATE POLICY "activity_logs_select" ON activity_logs FOR SELECT USING (
  group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND invitation_status = 'accepted')
);
CREATE POLICY "activity_logs_insert" ON activity_logs FOR INSERT WITH CHECK (
  user_id = auth.uid() AND
  group_id IN (SELECT group_id FROM group_members WHERE user_id = auth.uid() AND invitation_status = 'accepted')
);

-- Notifications policies
CREATE POLICY "notifications_select" ON notifications FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "notifications_insert" ON notifications FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "notifications_update" ON notifications FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "notifications_delete" ON notifications FOR DELETE USING (user_id = auth.uid());

-- ============================================================
-- Indexes
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_expenses_group_id ON expenses(group_id);
CREATE INDEX IF NOT EXISTS idx_expenses_paid_by ON expenses(paid_by);
CREATE INDEX IF NOT EXISTS idx_expense_splits_expense_id ON expense_splits(expense_id);
CREATE INDEX IF NOT EXISTS idx_expense_splits_user_id ON expense_splits(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_group_id ON payments(group_id);
CREATE INDEX IF NOT EXISTS idx_payments_paid_by ON payments(paid_by);
CREATE INDEX IF NOT EXISTS idx_payments_paid_to ON payments(paid_to);
CREATE INDEX IF NOT EXISTS idx_expense_comments_expense_id ON expense_comments(expense_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_group_id ON activity_logs(group_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(user_id, read);

-- ============================================================
-- Storage Buckets
-- ============================================================

INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true) ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  CREATE POLICY "receipts_upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'receipts' AND auth.uid() IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "receipts_select" ON storage.objects FOR SELECT USING (bucket_id = 'receipts' AND auth.uid() IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "avatars_upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.uid() IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "avatars_select" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "avatars_update" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid() IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
