'use client'

import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, Lock, LogOut, Trash2, ChevronRight, Loader2, MessageSquare, Send, X, Check } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'motion/react'
import { supabase } from '@/lib/supabase'
import { deleteUserAccount } from '@/app/actions/auth'
import { sendFeedback } from '@/app/actions/feedback'
import BottomNav from '@/components/BottomNav'
import ProtectedRoute from '@/components/ProtectedRoute'
import OnboardingModal from '@/components/OnboardingModal'

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserProfile {
  id: string
  name: string
  enrollment_no: string
  branch: string
  college: string
  mobile_no: string
  email: string
  batch: string
  created_at: string
  target_attendance: number | null
  theory_mode: string | null
  lab_mode: string | null
  primary_group: string | null
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
}

function modeLabel(mode: string | null) {
  return mode === 'hour' ? 'Per Hour' : 'Per Class'
}

// ─── Glass card style ─────────────────────────────────────────────────────────

const glassCard: React.CSSProperties = {
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
}

const GLASS_CARD_CLASS = 'bg-white/80 border border-white/60'

// ─── Change Password Modal ────────────────────────────────────────────────────

function ChangePasswordModal({ onClose, userEmail }: { onClose: () => void; userEmail: string }) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (newPassword !== confirmPassword) { setError('Passwords do not match.'); return }
    if (newPassword.length < 6) { setError('Password must be at least 6 characters.'); return }
    setLoading(true)
    try {
      // Step 1: Verify current password by re-authenticating
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: userEmail,
        password: currentPassword,
      })
      if (signInError) {
        setError('Incorrect current password.')
        return
      }

      // Step 2: Current password confirmed — update to new password
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
      if (updateError) { setError(updateError.message); return }
      setSuccess(true)
      setTimeout(onClose, 1800)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      ref={overlayRef}
      onClick={(e) => { if (e.target === overlayRef.current) onClose() }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(10,15,28,0.55)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
        transition={{ type: 'spring' as const, damping: 25, stiffness: 300 }}
        className="w-full max-w-sm rounded-3xl overflow-hidden bg-white/95 border border-white/70"
        style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', boxShadow: '0 24px 60px rgba(0,0,0,0.18)' }}
      >
        <div className="px-6 pt-5 pb-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">Change Password</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 cursor-pointer transition-colors"
              style={{ background: 'rgba(26,158,160,0.08)' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl px-4 py-3 text-sm text-danger" style={{ background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.20)' }}>
              {error}
            </div>
          )}

          {success ? (
            <div className="flex flex-col items-center text-center gap-3 py-4">
              <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'rgba(26,158,160,0.12)' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div>
                <p className="font-bold text-slate-900">Password updated!</p>
                <p className="text-sm text-slate-500 mt-0.5">Your new password is active.</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Current Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Current Password</label>
                <div className="relative">
                  <input
                    type={showCurrent ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Your current password"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
                  />
                  <button type="button" onClick={() => setShowCurrent((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                    aria-label={showCurrent ? 'Hide' : 'Show'}
                  >
                    {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Divider */}
              <div style={{ height: '1px', background: 'rgba(26,158,160,0.10)' }} />

              {/* New Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">New Password</label>
                <div className="relative">
                  <input
                    type={showNew ? 'text' : 'password'}
                    required minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
                  />
                  <button type="button" onClick={() => setShowNew((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                    aria-label={showNew ? 'Hide' : 'Show'}
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Confirm Password</label>
                <div className="relative">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
                  />
                  <button type="button" onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                    aria-label={showConfirm ? 'Hide' : 'Show'}
                  >
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button type="button" onClick={onClose}
                  className="py-3 rounded-xl text-sm font-semibold text-text-secondary cursor-pointer transition-colors"
                  style={{ background: 'rgba(26,158,160,0.06)', border: '1px solid rgba(26,158,160,0.15)' }}
                >
                  Cancel
                </button>
                <motion.button type="submit" disabled={loading} whileTap={{ scale: 0.96 }}
                  className="py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #1a9ea0 0%, #0d7c80 100%)', boxShadow: '0 4px 12px rgba(26,158,160,0.35)' }}
                >
                  {loading ? 'Saving…' : 'Update Password'}
                </motion.button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  )
}

// ─── Feedback Modal ───────────────────────────────────────────────────────────

const FEEDBACK_CATEGORIES = ['Bug', 'Feature Request', 'Suggestion', 'Issue', 'Other'] as const

function FeedbackModal({ onClose }: { onClose: () => void }) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const [category, setCategory] = useState<string>('Suggestion')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { setError('Session expired. Please log in again.'); return }
      const res = await sendFeedback(session.access_token, category, message)
      if (res.error) { setError(res.error); return }
      setSuccess(true)
      setTimeout(onClose, 1800)
    } catch {
      setError('Could not send feedback. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      ref={overlayRef}
      onClick={(e) => { if (e.target === overlayRef.current) onClose() }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(10,15,28,0.55)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
        transition={{ type: 'spring' as const, damping: 25, stiffness: 300 }}
        className="w-full max-w-md rounded-3xl overflow-hidden bg-white/95 border border-white/70"
        style={{ backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', boxShadow: '0 24px 60px rgba(0,0,0,0.18)' }}
      >
        <div className="px-6 pt-5 pb-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">Send Feedback</h2>
            <button
              onClick={onClose}
              aria-label="Close"
              className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 cursor-pointer transition-colors"
              style={{ background: 'rgba(26,158,160,0.08)' }}
            >
              <X size={16} strokeWidth={2.5} />
            </button>
          </div>
          <p className="text-sm text-slate-500 mb-5">Found a bug or have an idea? We read every message.</p>

          {error && (
            <div className="mb-4 rounded-xl px-4 py-3 text-sm text-danger" style={{ background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.20)' }}>
              {error}
            </div>
          )}

          {success ? (
            <div className="flex flex-col items-center text-center gap-3 py-4">
              <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'rgba(26,158,160,0.12)' }}>
                <Check size={22} color="#1a9ea0" strokeWidth={2.5} />
              </div>
              <div>
                <p className="font-bold text-slate-900">Thanks for the feedback!</p>
                <p className="text-sm text-slate-500 mt-0.5">Your message has been sent.</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Type</label>
                <div className="flex flex-wrap gap-2">
                  {FEEDBACK_CATEGORIES.map((c) => (
                    <button key={c} type="button" onClick={() => setCategory(c)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-all duration-200 active:scale-95"
                      style={category === c
                        ? { background: 'rgba(26,158,160,0.15)', border: '1.5px solid #1a9ea0', color: '#1a9ea0' }
                        : { background: 'transparent', borderColor: 'rgba(26,158,160,0.20)', color: '#7a93a8' }
                      }
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="feedback-message" className="block text-xs font-semibold text-slate-500 mb-1.5">Message</label>
                <textarea
                  id="feedback-message"
                  required
                  autoFocus
                  rows={6}
                  maxLength={5000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe the bug, feature, or improvement…"
                  className="w-full resize-none bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
                />
                <p className="text-[11px] text-slate-400 text-right mt-1">{message.length}/5000</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={onClose}
                  className="py-3 rounded-xl text-sm font-semibold text-text-secondary cursor-pointer transition-colors"
                  style={{ background: 'rgba(26,158,160,0.06)', border: '1px solid rgba(26,158,160,0.15)' }}
                >
                  Cancel
                </button>
                <motion.button type="submit" disabled={loading || !message.trim()} whileTap={{ scale: 0.96 }}
                  className="flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  style={{ background: 'linear-gradient(135deg, #1a9ea0 0%, #0d7c80 100%)', boxShadow: '0 4px 12px rgba(26,158,160,0.35)' }}
                >
                  {loading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  {loading ? 'Sending…' : 'Send'}
                </motion.button>
              </div>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  )
}

// ─── Edit Profile Modal ───────────────────────────────────────────────────────

function EditProfileModal({
  user,
  onClose,
  onSaved,
}: {
  user: UserProfile
  onClose: () => void
  onSaved: (updated: Partial<UserProfile>) => void
}) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: user.name || '',
    email: user.email || '',
    enrollment_no: user.enrollment_no || '',
    branch: user.branch || '',
    college: user.college || '',
    batch: user.batch || '',
    mobile_no: user.mobile_no || '',
  })

  // Lock scroll + Escape key
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey) }
  }, [onClose])

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { error: updateError } = await supabase
        .from('users')
        .update({
          name: form.name.trim(),
          email: form.email.trim(),
          enrollment_no: form.enrollment_no.trim(),
          branch: form.branch.trim(),
          college: form.college.trim(),
          batch: form.batch.trim(),
          mobile_no: form.mobile_no.trim(),
        })
        .eq('id', user.id)

      if (updateError) throw updateError
      onSaved({ ...form })
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to update profile.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      ref={overlayRef}
      onClick={(e) => { if (e.target === overlayRef.current) onClose() }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(10,15,28,0.55)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 12 }}
        transition={{ type: 'spring' as const, damping: 25, stiffness: 300 }}
        className="w-full max-w-md rounded-3xl overflow-hidden bg-white/95 border border-white/70"
        style={{
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.18)',
        }}
      >
        <div className="px-6 pt-5 pb-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">Edit Profile</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 cursor-pointer transition-colors"
              style={{ background: 'rgba(26,158,160,0.08)' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl px-4 py-3 text-sm text-danger" style={{ background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.20)' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Full Name</label>
              <input name="name" value={form.name} onChange={handleChange} required placeholder="e.g. Satyam Sharma"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500" />
            </div>

            {/* Email — read-only */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                Email
                <span className="ml-1.5 text-[10px] font-normal text-slate-400 tracking-wide">(cannot be changed)</span>
              </label>
              <input
                name="email" type="email" value={form.email}
                readOnly
                placeholder="e.g. satyam@university.edu"
                className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-400 placeholder:text-slate-300 cursor-not-allowed opacity-70 select-none"
              />
            </div>

            {/* Enrollment + Branch */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                  Enrollment No
                  <span className="ml-1 text-[9px] font-normal text-slate-400">(locked)</span>
                </label>
                <input
                  name="enrollment_no" value={form.enrollment_no}
                  readOnly
                  placeholder="2023BTCS001"
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-400 placeholder:text-slate-300 cursor-not-allowed opacity-70 select-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Branch</label>
                <input name="branch" value={form.branch} onChange={handleChange} placeholder="CSE"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500" />
              </div>
            </div>

            {/* College + Batch */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">College</label>
                <input name="college" value={form.college} onChange={handleChange} placeholder="NIT Kurukshetra"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Batch</label>
                <input name="batch" value={form.batch} onChange={handleChange} placeholder="2023-27"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500" />
              </div>
            </div>

            {/* Mobile */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Mobile No</label>
              <input name="mobile_no" type="tel" value={form.mobile_no} onChange={handleChange} placeholder="+91 98765 43210"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500" />
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button type="button" onClick={onClose}
                className="py-3 rounded-xl text-sm font-semibold text-text-secondary cursor-pointer transition-colors"
                style={{ background: 'rgba(26,158,160,0.06)', border: '1px solid rgba(26,158,160,0.15)' }}
              >
                Cancel
              </button>
              <motion.button type="submit" disabled={loading} whileTap={{ scale: 0.96 }}
                className="py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, #1a9ea0 0%, #0d7c80 100%)', boxShadow: '0 4px 12px rgba(26,158,160,0.35)' }}
              >
                {loading ? 'Saving…' : 'Save Changes'}
              </motion.button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  )
}

// ─── Row item inside a glass card ─────────────────────────────────────────────

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-center gap-4 px-5 py-3.5">
      <div
        className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: 'rgba(26,158,160,0.10)' }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-bold tracking-wider text-text-muted uppercase">{label}</p>
        <p className="text-sm font-semibold text-foreground truncate mt-0.5">{value || '—'}</p>
      </div>
    </div>
  )
}

// ─── SVG Icons ───────────────────────────────────────────────────────────────

const Icon = {
  Target: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>
    </svg>
  ),
  Book: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
    </svg>
  ),
  Flask: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 2v7.5L4 20h16L15 9.5V2"/><line x1="9" y1="2" x2="15" y2="2"/>
    </svg>
  ),
  Id: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="5" width="20" height="14" rx="2"/><line x1="8" y1="10" x2="16" y2="10"/><line x1="8" y1="14" x2="12" y2="14"/>
    </svg>
  ),
  Mail: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
    </svg>
  ),
  GradCap: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>
    </svg>
  ),
  Building: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  ),
  Calendar: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  ),
  Phone: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.77 1h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 8.91A16 16 0 0 0 15 15.91l.91-.91a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
    </svg>
  ),
  Sun: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
    </svg>
  ),
  Moon: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>
  ),
  Users: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1a9ea0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  ),
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const router = useRouter()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [loggingOut, setLoggingOut] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [showEditProfile, setShowEditProfile] = useState(false)
  const [showChangePassword, setShowChangePassword] = useState(false)
  const [showFeedback, setShowFeedback] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [toastMessage, setToastMessage] = useState('')

  // Attendance settings
  const [editingSettings, setEditingSettings] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [showModeWarning, setShowModeWarning] = useState(false)
  const [settingsForm, setSettingsForm] = useState({
    target_attendance: '75',
    theory_mode: 'class',
    lab_mode: 'class',
  })

  // Group (source of truth — persisted to DB, cached in localStorage)
  const [primaryGroup, setPrimaryGroup] = useState<string>('ALL')
  const [availableGroups, setAvailableGroups] = useState<string[]>([])
  const [editingGroup, setEditingGroup] = useState(false)
  const [groupDraft, setGroupDraft] = useState<string>('ALL')

  // ── Load ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    async function loadProfile() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const { data, error } = await supabase.from('users').select('*').eq('id', session.user.id).single()
      if (error || !data) return

      setUser(data)
      if (data.target_attendance === null || data.target_attendance === undefined) setShowOnboarding(true)
      setSettingsForm({
        target_attendance: data.target_attendance?.toString() || '75',
        theory_mode: data.theory_mode || 'class',
        lab_mode: data.lab_mode || 'class',
      })

      // DB is authoritative for primary_group; fall back to localStorage only if null
      const dbGroup = data.primary_group ?? localStorage.getItem('unitrack_primary_group') ?? 'ALL'
      setPrimaryGroup(dbGroup)
      setGroupDraft(dbGroup)
      if (data.primary_group) localStorage.setItem('unitrack_primary_group', data.primary_group)

      setLoading(false)
    }
    loadProfile()
  }, [])

  // ── Load available groups from the timetable (primary_group loaded above in loadProfile) ──
  useEffect(() => {
    // Fast localStorage read for initial display — loadProfile will overwrite with DB value
    const saved = localStorage.getItem('unitrack_primary_group')
    if (saved) { setPrimaryGroup(saved); setGroupDraft(saved) }

    async function loadGroups() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return
      const { data } = await supabase
        .from('timetable')
        .select('group_designation')
        .eq('user_id', session.user.id)
      const set = new Set<string>()
      ;(data ?? []).forEach((row: { group_designation: string | null }) => {
        const g = row.group_designation?.trim().toUpperCase()
        if (g && g !== 'ALL') set.add(g)
      })
      setAvailableGroups(Array.from(set).sort())
    }
    loadGroups()
  }, [])

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function handleLogout() {
    setLoggingOut(true)
    await supabase.auth.signOut()
    router.push('/login')
  }

  async function handleDelete() {
    if (!user) return
    setIsDeleting(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Session expired. Please log in again.')
      const res = await deleteUserAccount(session.access_token)
      if (res.error) {
        setToastMessage(res.error)
        setTimeout(() => setToastMessage(''), 3000)
        return
      }
      await supabase.auth.signOut()
      router.push('/signup')
    } catch (err: any) {
      setToastMessage(err.message || 'Failed to delete account')
      setTimeout(() => setToastMessage(''), 3000)
    } finally {
      setIsDeleting(false)
    }
  }

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return

    // A mode change recalculates all past and future attendance, so confirm first.
    const currentTheory = user.theory_mode || 'class'
    const currentLab = user.lab_mode || 'class'
    const modeChanged =
      settingsForm.theory_mode !== currentTheory ||
      settingsForm.lab_mode !== currentLab

    if (modeChanged) {
      setShowModeWarning(true)
      return
    }

    performSaveSettings()
  }

  async function performSaveSettings() {
    if (!user) return
    setSavingSettings(true)
    const target = parseInt(settingsForm.target_attendance, 10)
    const { error } = await supabase.from('users').update({
      target_attendance: target,
      theory_mode: settingsForm.theory_mode,
      lab_mode: settingsForm.lab_mode,
    }).eq('id', user.id)

    if (!error) {
      setUser((prev) => prev ? { ...prev, target_attendance: target, theory_mode: settingsForm.theory_mode, lab_mode: settingsForm.lab_mode } : prev)
      setEditingSettings(false)
    }
    setShowModeWarning(false)
    setSavingSettings(false)
  }

  function handleProfileSaved(updated: Partial<UserProfile>) {
    setUser((prev) => prev ? { ...prev, ...updated } : prev)
  }

  async function handleSaveGroup() {
    const { data: { session } } = await supabase.auth.getSession()
    if (session) {
      const { error } = await supabase
        .from('users')
        .update({ primary_group: groupDraft })
        .eq('id', session.user.id)
      if (error) {
        setToastMessage('Failed to save group preference.')
        setTimeout(() => setToastMessage(''), 3000)
        return
      }
    }
    setPrimaryGroup(groupDraft)
    localStorage.setItem('unitrack_primary_group', groupDraft)
    setEditingGroup(false)
  }

  // ── Loading ───────────────────────────────────────────────────────────────

  if (!user) return null

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <ProtectedRoute>
      {/* Onboarding */}
      {showOnboarding && (
        <OnboardingModal userId={user.id} onComplete={() => { setShowOnboarding(false); window.location.reload() }} />
      )}

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {showEditProfile && (
          <EditProfileModal
            user={user}
            onClose={() => setShowEditProfile(false)}
            onSaved={handleProfileSaved}
          />
        )}
      </AnimatePresence>

      {/* Change Password Modal */}
      <AnimatePresence>
        {showChangePassword && (
          <ChangePasswordModal
            onClose={() => setShowChangePassword(false)}
            userEmail={user.email}
          />
        )}
      </AnimatePresence>

      {/* Feedback Modal */}
      <AnimatePresence>
        {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} />}
      </AnimatePresence>

      <motion.main
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] }}
        className="flex-1 flex flex-col px-4 py-6 pb-28 max-w-lg mx-auto w-full"
        style={{ willChange: 'opacity, transform' }}
      >

        {/* ── Header title ───────────────────────────────────────────────── */}
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground mb-6">Profile</h1>

        {/* ── 1. Profile Hero Card ───────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.03, type: 'spring' as const, damping: 25 }}
          className="relative rounded-3xl overflow-hidden mb-4 shadow-xl"
          style={{ background: 'linear-gradient(135deg, #1a9ea0 0%, #0d7c80 55%, #0a6b70 100%)' }}
        >
          {/* Gloss overlay */}
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.02) 60%, transparent 100%)' }} />
          {/* Blob */}
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full pointer-events-none" style={{ background: 'rgba(255,255,255,0.07)', filter: 'blur(24px)' }} />

          <div className="relative p-6 flex flex-col items-center text-center">
            {/* Avatar circle */}
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center text-3xl font-extrabold mb-4"
              style={{ background: 'rgba(255,255,255,0.22)', border: '2.5px solid rgba(255,255,255,0.45)', color: 'white', backdropFilter: 'blur(8px)' }}
            >
              {initials(user.name)}
            </div>

            <h2 className="text-2xl font-extrabold text-white leading-tight">{user.name}</h2>
            <p className="text-white/70 text-sm font-medium mt-0.5">{user.email}</p>

            {/* Enrollment/Branch pill */}
            <div
              className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold text-white/90"
              style={{ background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.30)' }}
            >
              <span>{user.enrollment_no || '—'}</span>
              {user.branch && <><span className="opacity-50">·</span><span>{user.branch}</span></>}
              {user.batch  && <><span className="opacity-50">·</span><span>{user.batch}</span></>}
            </div>

            {/* Joined */}
            <p className="mt-3 text-[11px] text-white/50 font-medium">
              Joined {new Date(user.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
        </motion.div>

        {/* ── 2. Attendance Settings Card ────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06, type: 'spring' as const, damping: 25 }}
          className={`rounded-3xl overflow-hidden mb-4 ${GLASS_CARD_CLASS}`}
          style={glassCard}
        >
          {/* Section header */}
          <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid rgba(26,158,160,0.10)' }}>
            <h3 className="text-xs font-bold tracking-widest text-text-muted uppercase">Attendance Settings</h3>
            {!editingSettings && (
              <button
                onClick={() => setEditingSettings(true)}
                className="text-xs font-bold px-3 py-1 rounded-lg cursor-pointer transition-all duration-200 active:scale-95"
                style={{ background: 'rgba(26,158,160,0.10)', color: '#1a9ea0', border: '1px solid rgba(26,158,160,0.20)' }}
              >
                Edit
              </button>
            )}
          </div>

          {editingSettings ? (
            <form onSubmit={handleSaveSettings} className="p-5 space-y-4">
              {/* Target */}
              <div>
                <label className="block text-xs font-semibold text-text-muted mb-1.5">Target Attendance (%)</label>
                <input
                  type="number" min="1" max="100" required
                  value={settingsForm.target_attendance}
                  onChange={(e) => setSettingsForm((f) => ({ ...f, target_attendance: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500"
                />
              </div>

              {/* Theory mode */}
              <div>
                <label className="block text-xs font-semibold text-text-muted mb-1.5">Theory Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['class', 'hour'] as const).map((mode) => (
                    <button key={mode} type="button" onClick={() => setSettingsForm((f) => ({ ...f, theory_mode: mode }))}
                      className="py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-all duration-200 active:scale-95"
                      style={settingsForm.theory_mode === mode
                        ? { background: 'rgba(26,158,160,0.15)', border: '1.5px solid #1a9ea0', color: '#1a9ea0' }
                        : { background: 'transparent', borderColor: 'rgba(26,158,160,0.20)', color: '#7a93a8' }
                      }
                    >
                      {mode === 'class' ? 'Per Class' : 'Per Hour'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lab mode */}
              <div>
                <label className="block text-xs font-semibold text-text-muted mb-1.5">Lab Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['class', 'hour'] as const).map((mode) => (
                    <button key={mode} type="button" onClick={() => setSettingsForm((f) => ({ ...f, lab_mode: mode }))}
                      className="py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-all duration-200 active:scale-95"
                      style={settingsForm.lab_mode === mode
                        ? { background: 'rgba(26,158,160,0.15)', border: '1.5px solid #1a9ea0', color: '#1a9ea0' }
                        : { background: 'transparent', borderColor: 'rgba(26,158,160,0.20)', color: '#7a93a8' }
                      }
                    >
                      {mode === 'class' ? 'Per Class' : 'Per Hour'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button type="button" onClick={() => setEditingSettings(false)}
                  className="py-3 rounded-xl text-sm font-semibold cursor-pointer"
                  style={{ background: 'rgba(26,158,160,0.06)', border: '1px solid rgba(26,158,160,0.15)', color: '#7a93a8' }}
                >
                  Cancel
                </button>
                <button type="submit" disabled={savingSettings}
                  className="py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-60 transition-all duration-200 active:scale-95"
                  style={{ background: 'linear-gradient(135deg, #1a9ea0, #0d7c80)', boxShadow: '0 4px 12px rgba(26,158,160,0.30)' }}
                >
                  {savingSettings ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          ) : (
            <div style={{ borderTop: 'none' }}>
              <InfoRow icon={<Icon.Target />} label="Target Attendance" value={user.target_attendance != null ? `${user.target_attendance}%` : null} />
              <div style={{ height: '1px', background: 'rgba(26,158,160,0.07)', margin: '0 20px' }} />
              <InfoRow icon={<Icon.Book />} label="Theory Mode" value={modeLabel(user.theory_mode)} />
              <div style={{ height: '1px', background: 'rgba(26,158,160,0.07)', margin: '0 20px' }} />
              <InfoRow icon={<Icon.Flask />} label="Lab Mode" value={modeLabel(user.lab_mode)} />
            </div>
          )}
        </motion.div>

        {/* ── 3. Group Card ──────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12, type: 'spring' as const, damping: 25 }}
          className={`rounded-3xl overflow-hidden mb-4 ${GLASS_CARD_CLASS}`}
          style={glassCard}
        >
          {/* Section header */}
          <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid rgba(26,158,160,0.10)' }}>
            <h3 className="text-xs font-bold tracking-widest text-text-muted uppercase">Group</h3>
            {!editingGroup && (
              <button
                onClick={() => { setGroupDraft(primaryGroup); setEditingGroup(true) }}
                className="text-xs font-bold px-3 py-1 rounded-lg cursor-pointer transition-all duration-200 active:scale-95"
                style={{ background: 'rgba(26,158,160,0.10)', color: '#1a9ea0', border: '1px solid rgba(26,158,160,0.20)' }}
              >
                Edit
              </button>
            )}
          </div>

          {editingGroup ? (
            <div className="p-5 space-y-4">
              <p className="text-xs text-text-secondary leading-relaxed">
                Pick your primary group. This locks your Home schedule to the right classes. The Timetable explorer can still preview other groups.
              </p>

              {availableGroups.length === 0 ? (
                <div className="rounded-xl px-4 py-3 text-xs text-slate-500 leading-relaxed"
                  style={{ background: 'rgba(100,116,139,0.07)', border: '1px solid rgba(100,116,139,0.15)' }}>
                  No groups detected in your schedule. Upload your timetable or add group-labelled classes to enable this setting.
                </div>
              ) : (
                /* Group choices — specific groups first, then the 'All Groups' catch-all */
                <div className="grid grid-cols-4 gap-2">
                  {availableGroups.map((group) => {
                    const active = groupDraft.toUpperCase() === group.toUpperCase()
                    return (
                      <button
                        key={group}
                        type="button"
                        onClick={() => setGroupDraft(group)}
                        className="py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-all duration-200 active:scale-95"
                        style={active
                          ? { background: 'rgba(26,158,160,0.15)', border: '1.5px solid #1a9ea0', color: '#1a9ea0' }
                          : { background: 'transparent', borderColor: 'rgba(26,158,160,0.20)', color: '#7a93a8' }
                        }
                      >
                        {group}
                      </button>
                    )
                  })}
                  {/* Explicit 'All Groups' option — spans remaining columns */}
                  <button
                    type="button"
                    onClick={() => setGroupDraft('ALL')}
                    className="col-span-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-all duration-200 active:scale-95"
                    style={groupDraft.toUpperCase() === 'ALL'
                      ? { background: 'rgba(100,116,139,0.12)', border: '1.5px solid #64748b', color: '#475569' }
                      : { background: 'transparent', borderColor: 'rgba(100,116,139,0.20)', color: '#94a3b8' }
                    }
                  >
                    All Groups (no filter)
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button type="button" onClick={() => setEditingGroup(false)}
                  className="py-3 rounded-xl text-sm font-semibold cursor-pointer"
                  style={{ background: 'rgba(26,158,160,0.06)', border: '1px solid rgba(26,158,160,0.15)', color: '#7a93a8' }}
                >
                  Cancel
                </button>
                <button type="button" onClick={handleSaveGroup}
                  disabled={availableGroups.length === 0}
                  className="py-3 rounded-xl text-sm font-bold text-white cursor-pointer transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ background: 'linear-gradient(135deg, #1a9ea0, #0d7c80)', boxShadow: '0 4px 12px rgba(26,158,160,0.30)' }}
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <InfoRow
              icon={<Icon.Users />}
              label="Primary Group"
              value={primaryGroup.toUpperCase() === 'ALL' ? 'All Groups' : `Group ${primaryGroup}`}
            />
          )}
        </motion.div>

        {/* ── 4. Personal Details Card ───────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12, type: 'spring' as const, damping: 25 }}
          className={`rounded-3xl overflow-hidden mb-6 ${GLASS_CARD_CLASS}`}
          style={glassCard}
        >
          {/* Section header */}
          <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid rgba(26,158,160,0.10)' }}>
            <h3 className="text-xs font-bold tracking-widest text-text-muted uppercase">Personal Details</h3>
            <button
              onClick={() => setShowEditProfile(true)}
              className="text-xs font-bold px-3 py-1 rounded-lg cursor-pointer transition-all duration-200 active:scale-95"
              style={{ background: 'rgba(26,158,160,0.10)', color: '#1a9ea0', border: '1px solid rgba(26,158,160,0.20)' }}
            >
              Edit
            </button>
          </div>

          <div>
            {[
              { icon: <Icon.Id />,       label: 'Enrollment No', value: user.enrollment_no },
              { icon: <Icon.Mail />,     label: 'Email',         value: user.email },
              { icon: <Icon.GradCap />,  label: 'Branch',        value: user.branch },
              { icon: <Icon.Building />, label: 'College',       value: user.college },
              { icon: <Icon.Calendar />, label: 'Batch',         value: user.batch },
              { icon: <Icon.Phone />,    label: 'Mobile',        value: user.mobile_no },
            ].map(({ icon, label, value }, i, arr) => (
              <div key={label}>
                <InfoRow icon={icon} label={label} value={value} />
                {i < arr.length - 1 && <div style={{ height: '1px', background: 'rgba(26,158,160,0.07)', margin: '0 20px' }} />}
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Account Actions ─────────────────────────────────────────────── */}
        <div className={`rounded-3xl overflow-hidden ${GLASS_CARD_CLASS}`} style={glassCard}>
          <div className="px-5 py-4" style={{ borderBottom: '1px solid rgba(26,158,160,0.10)' }}>
            <h3 className="text-xs font-bold tracking-widest text-text-muted uppercase">Account</h3>
          </div>

          {/* Send Feedback */}
          <button
            type="button"
            onClick={() => setShowFeedback(true)}
            className="w-full flex items-center gap-4 px-5 py-3.5 text-left cursor-pointer transition-colors hover:bg-teal-500/5 active:bg-teal-500/10"
          >
            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(26,158,160,0.10)' }}>
              <MessageSquare size={15} color="#1a9ea0" strokeWidth={2} />
            </div>
            <span className="flex-1 text-sm font-semibold text-foreground">Send Feedback</span>
            <ChevronRight size={16} className="text-text-muted" />
          </button>

          <div style={{ height: '1px', background: 'rgba(26,158,160,0.07)', margin: '0 20px' }} />

          {/* Change Password */}
          <button
            type="button"
            onClick={() => setShowChangePassword(true)}
            className="w-full flex items-center gap-4 px-5 py-3.5 text-left cursor-pointer transition-colors hover:bg-teal-500/5 active:bg-teal-500/10"
          >
            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(26,158,160,0.10)' }}>
              <Lock size={15} color="#1a9ea0" strokeWidth={2} />
            </div>
            <span className="flex-1 text-sm font-semibold text-foreground">Change Password</span>
            <ChevronRight size={16} className="text-text-muted" />
          </button>

          <div style={{ height: '1px', background: 'rgba(26,158,160,0.07)', margin: '0 20px' }} />

          {/* Log Out */}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-4 px-5 py-3.5 text-left cursor-pointer disabled:opacity-50 transition-colors hover:bg-slate-500/5 active:bg-slate-500/10"
          >
            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(100,116,139,0.10)' }}>
              {loggingOut
                ? <Loader2 size={15} className="animate-spin text-slate-500" />
                : <LogOut size={15} className="text-slate-500" strokeWidth={2} />}
            </div>
            <span className="flex-1 text-sm font-semibold text-foreground">{loggingOut ? 'Signing out…' : 'Log Out'}</span>
          </button>
        </div>

        {/* ── Delete Account (low-emphasis, separated) ─────────────────────── */}
        <button
          type="button"
          onClick={() => setIsDeleteModalOpen(true)}
          className="mt-6 mb-4 mx-auto flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-red-600/80 cursor-pointer transition-colors hover:text-red-600 hover:bg-red-500/5 active:scale-95"
        >
          <Trash2 size={15} strokeWidth={2} />
          Delete Account
        </button>
      </motion.main>

      <BottomNav />

      {/* Delete Account Modal */}
      <AnimatePresence>
        {isDeleteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl max-w-sm w-full p-6 text-center shadow-xl"
            >
              <h3 className="text-xl font-bold text-slate-900 mb-2">Delete Account?</h3>
              <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                This action is irreversible and cannot be undone. All your attendance data, subjects, and profile information will be permanently lost.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  disabled={isDeleting}
                  className="flex-1 py-3 rounded-xl font-bold text-slate-600 bg-slate-100 disabled:opacity-50 cursor-pointer transition-active active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="flex-1 py-3 rounded-xl font-bold text-white bg-red-600 disabled:opacity-50 cursor-pointer transition-active active:scale-95"
                >
                  {isDeleting ? 'Deleting...' : 'Yes, Delete'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Attendance Mode Change Warning Modal */}
      <AnimatePresence>
        {showModeWarning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl max-w-sm w-full p-6 text-center shadow-xl"
            >
              <div className="w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center" style={{ background: 'rgba(245,158,11,0.12)' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Recalculate attendance?</h3>
              <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                Changing the counting mode recounts <span className="font-semibold text-slate-700">all</span> of your attendance, both past and future. Your percentages will be recalculated using the new mode. This affects how every recorded class is counted.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowModeWarning(false)}
                  disabled={savingSettings}
                  className="flex-1 py-3 rounded-xl font-bold text-slate-600 bg-slate-100 disabled:opacity-50 cursor-pointer transition-active active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={performSaveSettings}
                  disabled={savingSettings}
                  className="flex-1 py-3 rounded-xl font-bold text-white disabled:opacity-50 cursor-pointer transition-active active:scale-95"
                  style={{ background: 'linear-gradient(135deg, #1a9ea0, #0d7c80)' }}
                >
                  {savingSettings ? 'Saving…' : 'Recalculate'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 50, x: '-50%' }}
            className="fixed bottom-24 left-1/2 bg-red-600 text-white px-5 py-3 rounded-xl shadow-lg z-[60] text-sm font-semibold max-w-[90vw] text-center"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </ProtectedRoute>
  )
}
