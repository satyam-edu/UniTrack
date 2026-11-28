'use server'

import { supabaseAdmin } from '@/lib/supabase-server'

const FEEDBACK_TO = 'live.feedback.users@gmail.com'
const MAX_LEN = 5000
const RATE_LIMIT = 5                    // messages…
const RATE_WINDOW_MS = 60 * 60 * 1000   // …per hour, per user

const CATEGORIES = ['Bug', 'Feature Request', 'Suggestion', 'Issue', 'Other'] as const
export type FeedbackCategory = (typeof CATEGORIES)[number]

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Emails user feedback via Resend. Sender identity comes from the verified
 * session token + DB, never from client-supplied fields.
 */
export async function sendFeedback(
  accessToken: string,
  category: string,
  message: string,
): Promise<{ success?: boolean; error?: string }> {
  const text = message?.trim() ?? ''
  if (!text) return { error: 'Please write something first.' }
  if (text.length > MAX_LEN) return { error: `Message is too long (max ${MAX_LEN} characters).` }
  const cat: FeedbackCategory = (CATEGORIES as readonly string[]).includes(category) ? (category as FeedbackCategory) : 'Other'

  const { data: { user: authUser }, error: authError } = await supabaseAdmin.auth.getUser(accessToken)
  if (authError || !authUser) return { error: 'Session expired. Please log in again.' }

  // Rate limit: count this user's messages in the window.
  const since = new Date(Date.now() - RATE_WINDOW_MS).toISOString()
  const { count, error: countError } = await supabaseAdmin
    .from('feedback_log')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', authUser.id)
    .gte('created_at', since)
  if (countError) {
    console.error('[sendFeedback] rate-limit check failed:', countError)
    return { error: 'Could not send feedback. Please try again.' }
  }
  if ((count ?? 0) >= RATE_LIMIT) {
    return { error: "You've sent a lot of feedback recently. Please try again in an hour." }
  }

  // Log before sending so rapid parallel clicks are counted; removed again if the send fails.
  // ponytail: count-then-insert isn't atomic, a burst can slip 1–2 past the limit; use a DB function if that matters.
  const { data: logRow, error: logError } = await supabaseAdmin
    .from('feedback_log')
    .insert({ user_id: authUser.id, category: cat, message: text })
    .select('id')
    .single()
  if (logError || !logRow) {
    console.error('[sendFeedback] log insert failed:', logError)
    return { error: 'Could not send feedback. Please try again.' }
  }
  const dropLog = () => supabaseAdmin.from('feedback_log').delete().eq('id', logRow.id)

  const { data: profile } = await supabaseAdmin
    .from('users')
    .select('name, email, enrollment_no, branch, college, batch, mobile_no')
    .eq('id', authUser.id)
    .single()

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    console.error('[sendFeedback] RESEND_API_KEY is not set')
    await dropLog()
    return { error: 'Feedback is temporarily unavailable.' }
  }

  const sentAt = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', dateStyle: 'full', timeStyle: 'medium',
  }) + ' IST'

  const fields: [string, string | null | undefined][] = [
    ['Name', profile?.name],
    ['Email', profile?.email ?? authUser.email],
    ['Enrollment No', profile?.enrollment_no],
    ['Branch', profile?.branch],
    ['College', profile?.college],
    ['Batch', profile?.batch],
    ['Mobile', profile?.mobile_no],
    ['User ID', authUser.id],
    ['Sent At', sentAt],
  ]

  const rows = fields
    .map(([k, v]) => `<tr><td style="padding:3px 16px 3px 0;color:#94a3b8;white-space:nowrap;vertical-align:top">${k}</td><td style="padding:3px 0;color:#64748b">${esc(v || '—')}</td></tr>`)
    .join('')

  const senderName = profile?.name || authUser.email || 'A user'
  const senderMeta = [profile?.branch, profile?.batch, profile?.college].filter(Boolean).join(' · ')

  const html = `
<div style="background:#f1f5f9;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
  <div style="max-width:560px;margin:0 auto">
    <!-- Header: who + what, one glance -->
    <table style="width:100%;border-collapse:collapse;margin-bottom:12px"><tr>
      <td style="font-size:13px;color:#64748b">
        <span style="color:#0d7c80;font-weight:700">UniTrack</span> · Feedback from
        <span style="color:#0f172a;font-weight:600">${esc(senderName)}</span>
      </td>
      <td style="text-align:right">
        <span style="display:inline-block;background:#1a9ea0;color:#fff;font-size:11px;font-weight:700;letter-spacing:.5px;padding:4px 10px;border-radius:999px;text-transform:uppercase">${esc(cat)}</span>
      </td>
    </tr></table>

    <!-- Message: the focus -->
    <div style="background:#ffffff;border:2px solid #1a9ea0;border-radius:16px;padding:24px 26px;box-shadow:0 6px 20px rgba(13,124,128,.12)">
      <div style="font-size:18px;line-height:1.6;color:#0f172a;white-space:pre-wrap;word-wrap:break-word">${esc(text)}</div>
    </div>

    <!-- Sender details: quiet footer -->
    <div style="padding:18px 6px 0;font-size:12px;line-height:1.5">
      <div style="color:#64748b;margin-bottom:8px">
        ${esc(senderName)}${senderMeta ? ` · ${esc(senderMeta)}` : ''} · ${esc(sentAt)}
      </div>
      <table style="border-collapse:collapse">${rows}</table>
      <div style="color:#94a3b8;margin-top:12px">Reply to this email to respond directly to the user.</div>
    </div>
  </div>
</div>`

  const plain = `UniTrack Feedback — ${cat}\n\n${text}\n\n---\n` + fields.map(([k, v]) => `${k}: ${v || '—'}`).join('\n')

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.FEEDBACK_FROM || 'UniTrack Feedback <onboarding@resend.dev>',
        to: [FEEDBACK_TO],
        reply_to: profile?.email ?? authUser.email,
        subject: `[${cat}] Feedback from ${profile?.name || authUser.email || 'a user'}`,
        html,
        text: plain,
      }),
    })
    if (!res.ok) {
      console.error('[sendFeedback] Resend error:', res.status, await res.text())
      await dropLog()
      return { error: 'Could not send feedback. Please try again.' }
    }
    return { success: true }
  } catch (err) {
    console.error('[sendFeedback] fetch failed:', err)
    await dropLog()
    return { error: 'Could not send feedback. Please try again.' }
  }
}
