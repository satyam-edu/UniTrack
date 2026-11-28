'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Eye, EyeOff, IdCard, Lock, ArrowRight, Loader2, AlertCircle, CalendarCheck, TrendingUp, Sparkles } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { lookupEmailByEnrollment } from '@/app/actions/auth'

export default function LoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [form, setForm] = useState({
    enrollment_no: '',
    password: '',
  })

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErrorMessage('')
    setLoading(true)

    try {
      // Step 1: Look up email from enrollment number via Server Action
      const result = await lookupEmailByEnrollment(form.enrollment_no)

      if (result.error || !result.email) {
        setErrorMessage(result.error || 'No account found with this enrollment number.')
        return // STOP — do not call signInWithPassword
      }

      // Step 2: Sign in with the resolved email + user's password
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: result.email,
        password: form.password,
      })

      if (authError) {
        setErrorMessage(authError.message)
        return
      }

      // Step 3: Login successful — redirect into the app
      router.push('/')
    } catch (err: unknown) {
      console.error('Login failed:', err)
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred. Please try again.'
      )
    } finally {
      // CRITICAL: Always stop the loading spinner
      setLoading(false)
    }
  }

  const inputClass =
    'w-full bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-4 py-3 text-[15px] text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-none focus:ring-4 focus:ring-teal-500/15 focus:border-teal-500'

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-8 lg:py-12">
      <div className="w-full max-w-md lg:max-w-5xl lg:grid lg:grid-cols-2 lg:rounded-[2rem] lg:overflow-hidden lg:bg-white lg:shadow-[0_24px_70px_rgba(15,23,42,0.10)] lg:border lg:border-slate-200/70">

        {/* ── Brand panel (desktop) ─────────────────────────────────────── */}
        <aside
          className="hidden lg:flex relative flex-col justify-between p-12 text-white overflow-hidden"
          style={{ background: 'linear-gradient(150deg, #1a9ea0 0%, #0d7c80 55%, #0a5f63 100%)' }}
        >
          <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -left-16 bottom-10 w-56 h-56 rounded-full bg-white/5 blur-2xl pointer-events-none" />

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/unitrack-text-logo.webp" alt="UniTrack" className="relative h-8 w-auto self-start brightness-0 invert" />

          <div className="relative">
            <h2 className="text-4xl font-extrabold leading-tight tracking-tight">
              Never miss<br />the 75% mark again.
            </h2>
            <ul className="mt-8 space-y-4 text-white/85 text-sm">
              {[
                { Icon: CalendarCheck, text: 'Mark attendance in one tap from your timetable' },
                { Icon: TrendingUp, text: 'See exactly how many classes you can skip' },
                { Icon: Sparkles, text: 'Upload your timetable, we set up the rest' },
              ].map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
                    <Icon size={17} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <p className="relative text-xs text-white/50">Built for students, by a student.</p>
        </aside>

        {/* ── Form side ─────────────────────────────────────────────────── */}
        <section className="lg:p-14 flex flex-col justify-center">
          <div className="mb-8 text-center lg:text-left">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/unitrack-text-logo.webp" alt="UniTrack" className="mx-auto h-9 w-auto mb-6 lg:hidden" />
            <h1 className="text-[28px] font-extrabold tracking-tight text-slate-900">Welcome back</h1>
            <p className="text-slate-500 mt-1.5 text-sm">Sign in with your enrollment number to continue.</p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl p-6 space-y-5 border border-slate-200/70 shadow-[0_10px_40px_rgba(15,23,42,0.06)] lg:p-0 lg:border-0 lg:shadow-none lg:rounded-none"
          >
            {errorMessage && (
              <div role="alert" className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
                <AlertCircle size={17} className="flex-shrink-0 mt-px" />
                {errorMessage}
              </div>
            )}

            {/* Enrollment No */}
            <div>
              <label htmlFor="enrollment_no" className="block text-sm font-semibold text-slate-700 mb-1.5">
                Enrollment No
              </label>
              <div className="relative">
                <IdCard size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="enrollment_no"
                  name="enrollment_no"
                  type="text"
                  required
                  autoComplete="username"
                  value={form.enrollment_no}
                  onChange={handleChange}
                  placeholder="e.g. 013B5CS4908"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-sm font-semibold text-slate-700">
                  Password
                </label>
                <Link href="/forgot-password" className="text-xs font-semibold text-teal-600 hover:text-teal-700 transition-colors">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  className={`${inputClass} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="group w-full flex items-center justify-center gap-2 text-white font-bold py-3.5 rounded-xl transition-all duration-200 hover:brightness-110 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #1a9ea0 0%, #0d7c80 100%)', boxShadow: '0 8px 20px rgba(26,158,160,0.30)' }}
            >
              {loading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          {/* Footer link */}
          <p className="text-center lg:text-left text-sm text-slate-500 mt-6">
            Don&apos;t have an account?{' '}
            <Link href="/signup" className="text-teal-600 hover:text-teal-700 font-semibold">
              Create one
            </Link>
          </p>
        </section>
      </div>
    </main>
  )
}
