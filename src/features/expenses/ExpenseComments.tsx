import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import { Avatar } from '@/components/ui'
import { expenseService } from '@/services'
import { useAuthStore } from '@/stores'
import { formatRelativeTime } from '@/lib/utils'

interface ExpenseCommentsProps {
  expenseId: string
  groupId: string
}

export function ExpenseComments({ expenseId, groupId }: ExpenseCommentsProps) {
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [newComment, setNewComment] = useState('')

  const { data: comments = [] } = useQuery({
    queryKey: ['expense-comments', expenseId],
    queryFn: () => expenseService.getComments(expenseId),
  })

  const addMutation = useMutation({
    mutationFn: () => expenseService.addComment(expenseId, newComment, user!.id, groupId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expense-comments', expenseId] })
      setNewComment('')
    },
  })

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-medium text-gray-700">Comments</h4>

      {comments.length === 0 ? (
        <p className="text-sm text-gray-400">No comments yet</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-3">
              <Avatar name={comment.profile?.full_name || 'Unknown'} src={comment.profile?.avatar_url} size="sm" />
              <div className="flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-medium text-gray-900">{comment.profile?.full_name}</span>
                  <span className="text-xs text-gray-400">{formatRelativeTime(comment.created_at)}</span>
                </div>
                <p className="text-sm text-gray-600">{comment.content}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={(e) => { e.preventDefault(); if (newComment.trim()) addMutation.mutate() }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Add a comment..."
          className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
        />
        <button
          type="submit"
          disabled={!newComment.trim() || addMutation.isPending}
          className="rounded-lg bg-gray-900 p-2 text-white hover:bg-gray-800 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  )
}
