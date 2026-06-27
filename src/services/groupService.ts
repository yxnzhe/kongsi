import { supabase } from '@/lib/supabase'
import type { Group, GroupMember, CreateGroupInput, ActivityLog } from '@/types'

export const groupService = {
  async getGroups(): Promise<Group[]> {
    const { data, error } = await supabase
      .from('groups')
      .select('*')
      .order('created_at', { ascending: false })
    if (error) throw error
    return data
  },

  async getGroup(groupId: string): Promise<Group> {
    const { data, error } = await supabase
      .from('groups')
      .select('*')
      .eq('id', groupId)
      .single()
    if (error) throw error
    return data
  },

  async createGroup(input: CreateGroupInput, userId: string): Promise<Group> {
    const { data, error } = await supabase
      .from('groups')
      .insert({ ...input, created_by: userId })
      .select()
      .single()
    if (error) throw error

    // Add creator as owner
    await supabase.from('group_members').insert({
      group_id: data.id,
      user_id: userId,
      role: 'owner',
      invitation_status: 'accepted',
      joined_at: new Date().toISOString(),
    })

    // Log activity
    await supabase.from('activity_logs').insert({
      group_id: data.id,
      user_id: userId,
      action: 'created the group',
      entity_type: 'group',
      entity_id: data.id,
    })

    return data
  },

  async updateGroup(groupId: string, updates: Partial<CreateGroupInput>): Promise<Group> {
    const { data, error } = await supabase
      .from('groups')
      .update(updates)
      .eq('id', groupId)
      .select()
      .single()
    if (error) throw error
    return data
  },

  async deleteGroup(groupId: string): Promise<void> {
    const { error } = await supabase.from('groups').delete().eq('id', groupId)
    if (error) throw error
  },

  async getMembers(groupId: string): Promise<GroupMember[]> {
    const { data, error } = await supabase
      .rpc('get_group_members_with_profiles', { gid: groupId })
    if (error) throw error
    if (!data || data.length === 0) return []

    return data.map((row: Record<string, unknown>) => ({
      id: row.id,
      group_id: row.group_id,
      user_id: row.user_id,
      role: row.role,
      invitation_status: row.invitation_status,
      invited_by: row.invited_by,
      invited_email: row.invited_email,
      joined_at: row.joined_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
      profile: row.profile_id ? {
        id: row.profile_id,
        email: row.profile_email,
        full_name: row.profile_full_name,
        avatar_url: row.profile_avatar_url,
      } : null,
    })) as GroupMember[]
  },

  async inviteMember(groupId: string, email: string, invitedBy: string): Promise<void> {
    // Check if user exists
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', email)
      .single()

    const { error } = await supabase.from('group_members').insert({
      group_id: groupId,
      user_id: profile?.id ?? null,
      invited_email: email,
      invited_by: invitedBy,
      role: 'member',
      invitation_status: profile ? 'pending' : 'pending',
    })
    if (error) throw error

    // Create notification for the user if they exist
    if (profile) {
      const { data: group } = await supabase
        .from('groups')
        .select('name')
        .eq('id', groupId)
        .single()

      await supabase.from('notifications').insert({
        user_id: profile.id,
        type: 'group_invite',
        title: 'Group Invitation',
        message: `You have been invited to join "${group?.name}"`,
        data: { group_id: groupId },
      })
    }

    // Log activity
    await supabase.from('activity_logs').insert({
      group_id: groupId,
      user_id: invitedBy,
      action: `invited ${email}`,
      entity_type: 'member',
    })
  },

  async acceptInvitation(memberId: string, groupId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from('group_members')
      .update({
        invitation_status: 'accepted',
        joined_at: new Date().toISOString(),
      })
      .eq('id', memberId)
    if (error) throw error

    await supabase.from('activity_logs').insert({
      group_id: groupId,
      user_id: userId,
      action: 'joined the group',
      entity_type: 'member',
      entity_id: memberId,
    })
  },

  async declineInvitation(memberId: string): Promise<void> {
    const { error } = await supabase
      .from('group_members')
      .update({ invitation_status: 'declined' })
      .eq('id', memberId)
    if (error) throw error
  },

  async removeMember(memberId: string): Promise<void> {
    const { error } = await supabase.from('group_members').delete().eq('id', memberId)
    if (error) throw error
  },

  async leaveGroup(groupId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', userId)
    if (error) throw error
  },

  async uploadGroupAvatar(groupId: string, file: File): Promise<string> {
    const fileExt = file.name.split('.').pop()
    const filePath = `groups/${groupId}/avatar.${fileExt}`
    const { error } = await supabase.storage.from('avatars').upload(filePath, file, { upsert: true })
    if (error) throw error
    const { data } = supabase.storage.from('avatars').getPublicUrl(filePath)
    return data.publicUrl
  },

  async getActivityLogs(groupId: string): Promise<ActivityLog[]> {
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*, profile:profiles(*)')
      .eq('group_id', groupId)
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) throw error
    return data.map((a: Record<string, unknown>) => ({ ...a, profile: a.profile })) as ActivityLog[]
  },

  async getPendingInvitations(userId: string): Promise<GroupMember[]> {
    const { data, error } = await supabase
      .from('group_members')
      .select('*, group:groups(*)')
      .eq('user_id', userId)
      .eq('invitation_status', 'pending')
    if (error) throw error
    return data as GroupMember[]
  },

  async generateInviteLink(groupId: string): Promise<string> {
    const token = crypto.randomUUID()
    const { error } = await supabase
      .from('groups')
      .update({ invite_token: token })
      .eq('id', groupId)
    if (error) throw error
    return token
  },

  async revokeInviteLink(groupId: string): Promise<void> {
    const { error } = await supabase
      .from('groups')
      .update({ invite_token: null })
      .eq('id', groupId)
    if (error) throw error
  },

  async getGroupByInviteToken(token: string): Promise<Group | null> {
    const { data, error } = await supabase
      .rpc('get_group_by_invite_token', { token })
    if (error || !data || data.length === 0) return null
    return data[0] as Group
  },

  async joinViaInviteToken(groupId: string, userId: string): Promise<void> {
    // Check if already a member
    const { data: existing } = await supabase
      .from('group_members')
      .select('id, invitation_status')
      .eq('group_id', groupId)
      .eq('user_id', userId)
      .single()

    if (existing) {
      if (existing.invitation_status !== 'accepted') {
        // Update existing pending/declined invite to accepted
        const { error } = await supabase
          .from('group_members')
          .update({ invitation_status: 'accepted', joined_at: new Date().toISOString() })
          .eq('id', existing.id)
        if (error) throw error
      }
      return
    }

    // Insert new member
    const { error } = await supabase.from('group_members').insert({
      group_id: groupId,
      user_id: userId,
      role: 'member',
      invitation_status: 'accepted',
      joined_at: new Date().toISOString(),
    })
    if (error) throw error

    await supabase.from('activity_logs').insert({
      group_id: groupId,
      user_id: userId,
      action: 'joined via invite link',
      entity_type: 'member',
    })
  },
}
