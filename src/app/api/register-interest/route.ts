import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

type InterestSubmission = {
  name: string
  organisation: string
  email: string
  phone: string | null
  sport: string
  tournament_type: string
  expected_format: string
  team_count: string
  location: string | null
  expected_date: string | null
  notes: string | null
}

function row(label: string, value: string) {
  return `
    <tr>
      <td style="padding:8px 12px;background:#f8fafc;font-weight:600;color:#1a2d4f;width:180px;border:1px solid #e2e8f0;vertical-align:top;">${label}</td>
      <td style="padding:8px 12px;border:1px solid #e2e8f0;color:#374151;">${value}</td>
    </tr>`
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function nullableText(value: unknown) {
  const trimmed = text(value)
  return trimmed.length > 0 ? trimmed : null
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

async function saveSubmission(submission: InterestSubmission) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceKey) {
    console.error('Supabase service role is not configured for interest registration storage')
    return false
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await admin.from('interest_registrations').insert(submission)

  if (error) {
    console.error('Interest registration save error:', error)
    return false
  }

  return true
}

async function sendNotification(submission: InterestSubmission, html: string) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    console.error('RESEND_API_KEY is not configured')
    return false
  }

  const toEmail = process.env.INTEREST_EMAIL ?? 'bav.j.patel@gmail.com'
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.INTEREST_EMAIL_FROM ?? 'TournaMate <onboarding@resend.dev>',
      to: [toEmail],
      reply_to: submission.email,
      subject: `Interest: ${submission.name} - ${submission.organisation} (${submission.sport})`,
      html,
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    console.error('Resend error:', err)
    return false
  }

  return true
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const submission: InterestSubmission = {
    name: text('name' in body ? body.name : ''),
    organisation: text('organisation' in body ? body.organisation : ''),
    email: text('email' in body ? body.email : ''),
    phone: nullableText('phone' in body ? body.phone : ''),
    sport: text('sport' in body ? body.sport : ''),
    tournament_type: text('tournamentType' in body ? body.tournamentType : ''),
    expected_format: text('format' in body ? body.format : ''),
    team_count: text('teamCount' in body ? body.teamCount : ''),
    location: nullableText('location' in body ? body.location : ''),
    expected_date: nullableText('expectedDate' in body ? body.expectedDate : ''),
    notes: nullableText('notes' in body ? body.notes : ''),
  }

  if (
    !submission.name ||
    !submission.organisation ||
    !submission.email ||
    !submission.sport ||
    !submission.tournament_type ||
    !submission.expected_format ||
    !submission.team_count
  ) {
    return NextResponse.json({ error: 'Please fill in all required fields.' }, { status: 400 })
  }

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:0 auto;color:#111827;">
      <div style="background:#1a2d4f;padding:24px 32px;border-radius:8px 8px 0 0;">
        <h1 style="margin:0;font-size:22px;color:#ffffff;">New Registration of Interest</h1>
        <p style="margin:4px 0 0;font-size:13px;color:#94a3b8;">TournaMate - tournament platform</p>
      </div>
      <div style="background:#ffffff;padding:24px 32px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;">
        <table style="width:100%;border-collapse:collapse;">
          ${row('Name', escapeHtml(submission.name))}
          ${row('Organisation', escapeHtml(submission.organisation))}
          ${row('Email', `<a href="mailto:${escapeHtml(submission.email)}" style="color:#f47c20;">${escapeHtml(submission.email)}</a>`)}
          ${submission.phone ? row('Phone', escapeHtml(submission.phone)) : ''}
          ${row('Sport', escapeHtml(submission.sport))}
          ${row('Tournament Type', escapeHtml(submission.tournament_type))}
          ${row('Expected Format', escapeHtml(submission.expected_format))}
          ${row('Number of Teams', escapeHtml(submission.team_count))}
          ${submission.location ? row('Location / Region', escapeHtml(submission.location)) : ''}
          ${submission.expected_date ? row('Expected Date', escapeHtml(submission.expected_date)) : ''}
          ${submission.notes ? row('Additional Notes', escapeHtml(submission.notes).replace(/\n/g, '<br>')) : ''}
        </table>
        <p style="margin-top:24px;font-size:12px;color:#9ca3af;">
          Submitted via the TournaMate Register Your Interest form. Reply directly to this email to respond to ${escapeHtml(submission.name)}.
        </p>
      </div>
    </div>`

  const saved = await saveSubmission(submission)
  const emailSent = await sendNotification(submission, html)

  if (saved) {
    return NextResponse.json({ success: true, emailSent })
  }

  if (emailSent) {
    return NextResponse.json({ success: true, emailSent, saved: false })
  }

  return NextResponse.json(
    { error: 'We could not save your interest right now. Please contact support.' },
    { status: 500 }
  )
}
