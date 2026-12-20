'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase'
import { buildIsoFromLondonTime, getLondonTimeHHmm } from '@/lib/time'
import type { Court, ScheduleEvent } from '@/lib/types'

interface BreakEditFormProps {
  mode: 'create' | 'edit'
  tournamentId: string
  /** The competition date this break belongs to, as YYYY-MM-DD. */
  baseDate: string
  /** Courts available on this date, for the per-court scope picker. */
  courts: Court[]
  scheduleEvent?: ScheduleEvent
  onSaved: () => void
  onCancel: () => void
}

const ALL_COURTS = '__all__'

export default function BreakEditForm({
  mode,
  tournamentId,
  baseDate,
  courts,
  scheduleEvent,
  onSaved,
  onCancel,
}: BreakEditFormProps) {
  const [name, setName] = useState(scheduleEvent?.name ?? '')
  const [startTime, setStartTime] = useState(
    scheduleEvent ? getLondonTimeHHmm(scheduleEvent.start_time) : '12:00'
  )
  const [endTime, setEndTime] = useState(
    scheduleEvent ? getLondonTimeHHmm(scheduleEvent.end_time) : '13:00'
  )
  const [court, setCourt] = useState<string>(
    scheduleEvent?.court ?? ALL_COURTS
  )
  const [notes, setNotes] = useState(scheduleEvent?.notes ?? '')
  const [saving, setSaving] = useState(false)

  const supabase = createClient()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const trimmed = name.trim()
    if (!trimmed) {
      toast.error('Break name is required.')
      return
    }
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
      toast.error('Start and end times must be HH:MM.')
      return
    }
    if (endTime <= startTime) {
      toast.error('End time must be after start time.')
      return
    }

    // Breaks are stored as timestamps, so anchor the HH:MM to this
    // competition date the same way fixture kickoff times are built.
    const baseIso = `${baseDate}T08:00:00.000Z`
    const payload = {
      tournament_id: tournamentId,
      name: trimmed,
      start_time: buildIsoFromLondonTime(baseIso, startTime),
      end_time: buildIsoFromLondonTime(baseIso, endTime),
      court: court === ALL_COURTS ? null : court,
      notes: notes.trim() || null,
    }

    setSaving(true)
    const { data, error } =
      mode === 'create'
        ? await supabase.from('schedule_events').insert(payload).select()
        : await supabase
            .from('schedule_events')
            .update(payload)
            .eq('id', scheduleEvent!.id)
            .select()
    setSaving(false)

    if (error) {
      toast.error(`Could not save: ${error.message}`)
      return
    }
    if (!data || data.length === 0) {
      toast.error(
        mode === 'create'
          ? 'Insert blocked by RLS — check the schedule_events_auth_insert policy.'
          : 'Update blocked by RLS — check the schedule_events_auth_update policy.'
      )
      return
    }
    toast.success(mode === 'create' ? 'Break added' : 'Break saved')
    onSaved()
  }

  const inputClass =
    'w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus:border-mk-red focus:outline-none focus:ring-1 focus:ring-mk-red dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50'
  const labelClass =
    'mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="break-edit-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
        <header className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-mk-red">
            Schedule break
          </p>
          <h2
            id="break-edit-title"
            className="mt-1 text-base font-bold text-zinc-900 dark:text-zinc-50"
          >
            {mode === 'create' ? 'New break' : 'Edit break'}
          </h2>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="break-name" className={labelClass}>
              What is it?
            </label>
            <input
              id="break-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Lunch"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              For example Lunch, Results verification, or Presentations.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="break-start" className={labelClass}>
                Starts
              </label>
              <input
                id="break-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="break-end" className={labelClass}>
                Ends
              </label>
              <input
                id="break-end"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="break-court" className={labelClass}>
              Applies to
            </label>
            <select
              id="break-court"
              value={court}
              onChange={(e) => setCourt(e.target.value)}
              className={inputClass}
            >
              <option value={ALL_COURTS}>All courts</option>
              {courts.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} only
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              All courts pauses the whole venue. Pick a single court to take
              just that one out of play.
            </p>
          </div>

          <div>
            <label htmlFor="break-notes" className={labelClass}>
              Notes <span className="font-normal text-zinc-500">(optional)</span>
            </label>
            <textarea
              id="break-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anything organisers should know"
              className={inputClass}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-mk-red px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-mk-red-dark disabled:opacity-60"
            >
              {saving ? 'Saving…' : mode === 'create' ? 'Add break' : 'Save break'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
