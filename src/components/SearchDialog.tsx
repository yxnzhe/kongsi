import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search, X, Users, Receipt } from 'lucide-react'
import { useUIStore } from '@/stores'
import { groupService, expenseService } from '@/services'
import { useAuthStore } from '@/stores'


export function SearchDialog() {
  const { searchOpen, setSearchOpen } = useUIStore()
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')

  const { data: groups = [] } = useQuery({
    queryKey: ['groups'],
    queryFn: groupService.getGroups,
    enabled: searchOpen,
  })

  const { data: recentExpenses = [] } = useQuery({
    queryKey: ['recent-expenses', user?.id],
    queryFn: () => expenseService.getRecentExpenses(user!.id, 50),
    enabled: searchOpen && !!user,
  })

  // Keyboard shortcut to open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && !searchOpen && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault()
        setSearchOpen(true)
      }
      if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [searchOpen, setSearchOpen])

  // Focus input when opened
  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 100)
      setQuery('')
    }
  }, [searchOpen])

  if (!searchOpen) return null

  const q = query.toLowerCase()
  const filteredGroups = groups.filter((g) =>
    g.name.toLowerCase().includes(q) || g.description?.toLowerCase().includes(q)
  )
  const filteredExpenses = recentExpenses.filter((e) =>
    e.title.toLowerCase().includes(q) || e.description?.toLowerCase().includes(q)
  )

  const handleSelect = (path: string) => {
    navigate(path)
    setSearchOpen(false)
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 pt-[15vh]" onClick={() => setSearchOpen(false)}>
      <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3">
          <Search className="h-5 w-5 text-gray-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search groups, expenses..."
            className="flex-1 bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
          />
          <button onClick={() => setSearchOpen(false)} className="rounded p-1 text-gray-400 hover:bg-gray-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {query.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">Type to search...</p>
          ) : (filteredGroups.length === 0 && filteredExpenses.length === 0) ? (
            <p className="py-8 text-center text-sm text-gray-400">No results found</p>
          ) : (
            <>
              {filteredGroups.length > 0 && (
                <div>
                  <p className="px-3 py-1.5 text-xs font-medium text-gray-400 uppercase">Groups</p>
                  {filteredGroups.map((group) => (
                    <button
                      key={group.id}
                      onClick={() => handleSelect(`/groups/${group.id}`)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-gray-50"
                    >
                      <Users className="h-4 w-4 text-gray-400" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">{group.name}</p>
                        {group.description && <p className="text-xs text-gray-500 truncate">{group.description}</p>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {filteredExpenses.length > 0 && (
                <div>
                  <p className="px-3 py-1.5 text-xs font-medium text-gray-400 uppercase">Expenses</p>
                  {filteredExpenses.slice(0, 10).map((expense) => (
                    <button
                      key={expense.id}
                      onClick={() => handleSelect(`/groups/${expense.group_id}`)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-gray-50"
                    >
                      <Receipt className="h-4 w-4 text-gray-400" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">{expense.title}</p>
                        <p className="text-xs text-gray-500">{expense.currency} {expense.amount}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
