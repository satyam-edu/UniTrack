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
    .map(([k, v]) => `<tr><td style="padding:6px 12px;color:#64748b;white-space:nowrap">${k}</td><td style="padding:6px 12px;color:#0f172a;font-weight:600">${esc(v || '—')}</td></tr>`)
    .join('')

  const html = `
<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto">
  <div style="background:linear-gradient(135deg,#1a9ea0,#0d7c80);color:#fff;padding:20px 24px;border-radius:16px 16px 0 0">
    <div style="font-size:12px;opacity:.8;letter-spacing:1px;text-transform:uppercase">UniTrack Feedback</div>
    <div style="font-size:20px;font-weight:800;margin-top:4px">${esc(cat)}</div>
  </div>
  <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 16px 16px;padding:20px 24px">
    <div style="font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px">Message</div>
    <div style="background:#f8fafc;border-left:3px solid #1a9ea0;padding:14px 16px;border-radius:8px;white-space:pre-wrap;color:#0f172a;line-height:1.5">${esc(text)}</div>
    <div style="font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:1px;margin:20px 0 8px">Sender</div>
    <table style="border-collapse:collapse;font-size:14px;width:100%">${rows}</table>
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
