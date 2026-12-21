import { useEffect, useState } from 'react'

import { useMembers } from '@/lib/api/hooks/useMembers'
import type { MemberRow } from '@/lib/api/members'
import { useTr } from '@/lib/i18n/copy'

/**
 * Searchable member selector backed by `/api/v1/admin/members?q=...`.
 * Accepts selecting by name/email or typing a numeric member ID directly.
 */
export function MemberAutocomplete({
  id,
  label = 'Member',
  value,
  onChange,
  placeholder = 'Search name, email, or ID…',
}: {
  id: string
  label?: string
  value: string
  onChange: (memberId: string, member?: MemberRow) => void
  placeholder?: string
}) {
  const tr = useTr()
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [open, setOpen] = useState(false)
  const [selectedLabel, setSelectedLabel] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 200)
    return () => window.clearTimeout(timer)
  }, [query])

  const shouldSearch = open && debounced.length >= 1 && !/^\d+$/.test(debounced)
  const members = useMembers({
    q: shouldSearch ? debounced : undefined,
    page: 1,
    pageSize: 8,
  })
  const items = shouldSearch ? (members.data?.items ?? []) : []

  function handleInputChange(next: string) {
    setQuery(next)
    setSelectedLabel('')
    setOpen(true)
    if (/^\d+$/.test(next.trim())) {
      onChange(next.trim())
    } else if (!next.trim()) {
      onChange('')
    }
  }

  function pick(member: MemberRow) {
    const display = member.displayName || member.email
    setSelectedLabel(`${display} · ${member.email} (#${member.id})`)
    setQuery(display)
    setOpen(false)
    onChange(String(member.id), member)
  }

  function clear() {
    setQuery('')
    setDebounced('')
    setSelectedLabel('')
    setOpen(false)
    onChange('')
  }

  return (
    <div className="relative space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {tr(label)}
      </label>
      <div className="flex items-center gap-1.5">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={`${id}-listbox`}
          aria-autocomplete="list"
          className="admin-input w-full"
          value={query || value}
          placeholder={tr(placeholder)}
          onFocus={() => setOpen(true)}
          onChange={(e) => handleInputChange(e.target.value)}
        />
        {value || query ? (
          <button
            type="button"
            className="text-muted-foreground shrink-0 px-2 text-xs underline"
            onClick={clear}
          >
            ×
          </button>
        ) : null}
      </div>
      {selectedLabel ? (
        <p className="text-muted-foreground m-0 text-xs">{selectedLabel}</p>
      ) : null}
      {open && shouldSearch && items.length > 0 ? (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded border bg-white p-1 shadow-lg dark:bg-zinc-900"
        >
          {items.map((m) => (
            <li key={m.id} role="option" aria-selected={String(m.id) === value}>
              <button
                type="button"
                className="w-full rounded px-2 py-1.5 text-start text-xs hover:bg-muted"
                onClick={() => pick(m)}
              >
                <span className="font-medium">{m.displayName || m.email}</span>{' '}
                <span className="text-muted-foreground">
                  · {m.email} (#{m.id})
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
