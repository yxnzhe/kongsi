-- Add invite token to groups
ALTER TABLE groups ADD COLUMN IF NOT EXISTS invite_token UUID UNIQUE;

-- Anyone can look up a group by its invite token (to show the join page)
CREATE POLICY "groups_select_by_invite_token" ON groups
  FOR SELECT USING (invite_token IS NOT NULL);
