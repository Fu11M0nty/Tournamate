'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import BreakEditForm from './BreakEditForm'
import ConfirmDialog from './ConfirmDialog'
import { createClient } from '@/lib/supabase'
import { getLondonTimeHHmm } from '@/lib/time'
import type { Court, ScheduleEvent } from '@/lib/types'

interface BreaksManagerProps {
  tournamentId: string
  /** The competition date being planned, as YYYY-MM-DD. */
  baseDate: string | null
  /** Breaks already on this date. */
  breaks: ScheduleEvent[]
  /** Courts on this date, for the scope picker. */
  courts: Court[]
  onChanged: () => void
}

export default function BreaksManager({
  tournamentId,
  baseDate,
  breaks,
  courts,
  onChanged,
}: BreaksManagerProps) {
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<ScheduleEvent | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<ScheduleEvent | null>(null)

  const supabase = createClient()

  const sorted = [...breaks].sort((a, b) =>
    a.start_time.localeCompare(b.start_time)
  )

  async function confirmDelete(evt: ScheduleEvent) {
    setPendingDelete(null)
    setBusyId(evt.id)
    const { data, error } = await supabase
      .from('schedule_events')
      .delete()
      .eq('id', evt.id)
      .select()
    setBusyId(null)
    if (error) {
      toast.error(`Could not delete: ${error.message}`)
      return
    }
    if (!data || data.length === 0) {
      toast.error('Delete blocked by RLS.')
      return
    }
    toast.success(`Removed ${evt.name}`)
    onChanged()
  }

  return (
    <div className="space-y-2 rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/40">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Breaks ({sorted.length})
        </p>
        <button
          type="button"
          onClick={() => setCreating(true)}
          disabled={!baseDate}
          title={
            baseDate
              ? undefined
              : 'This competition date has no calendar date set yet.'
          }
          className="rounded-md bg-mk-red px-3 py-1 text-xs font-semibold text-white shadow-sm hover:bg-mk-red-dark disabled:opacity-60"
        >
          New break
        </button>
      </div>

      {sorted.length === 0 ? (
        <p className="rounded border border-dashed border-zinc-300 p-3 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          No breaks on this date. Add one to hold time for lunch, verifying
          results, or presentations — auto-plan will keep fixtures out of it.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-200 overflow-hidden rounded-md border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
          {sorted.map((evt) => (
            <li
              key={evt.id}
              className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm"
            >
              <span className="min-w-0 flex-1 truncate font-semibold text-zinc-900 dark:text-zinc-100">
                {evt.name}
              </span>
              <span className="text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                {getLondonTimeHHmm(evt.start_time)} –{' '}
                {getLondonTimeHHmm(evt.end_time)}
              </span>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {evt.court ?? 'All courts'}
              </span>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(evt)}
                  className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs font-semibold text-zinc-700 shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(evt)}
                  disabled={busyId === evt.id}
                  className="rounded-md border border-red-300 bg-white px-2 py-1 text-xs font-semibold text-red-700 shadow-sm hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950"
                >
                  {busyId === evt.id ? '…' : 'Remove'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {creating && baseDate && (
        <BreakEditForm
          mode="create"
          tournamentId={tournamentId}
          baseDate={baseDate}
          courts={courts}
          onSaved={() => {
            setCreating(false)
            onChanged()
          }}
          onCancel={() => setCreating(false)}
        />
      )}
      {editing && baseDate && (
        <BreakEditForm
          mode="edit"
          tournamentId={tournamentId}
          baseDate={baseDate}
          courts={courts}
          scheduleEvent={editing}
          onSaved={() => {
            setEditing(null)
            onChanged()
          }}
          onCancel={() => setEditing(null)}
        />
      )}
      {pendingDelete && (
        <ConfirmDialog
          title={`Remove "${pendingDelete.name}"?`}
          message="Fixtures already scheduled stay where they are. Re-run auto-plan if you want the freed time used."
          confirmLabel="Remove break"
          onConfirm={() => confirmDelete(pendingDelete)}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  )
}
