import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lock, LogIn, UserPlus, Stethoscope, ArrowRight, HeartHandshake } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { PublicHeader } from '@/components/brand/PublicHeader'
import { SiteFooter } from '@/components/brand/SiteFooter'
import { Button } from '@/components/ui/button'

interface AuthPageProps {
  initialMode: 'login' | 'register'
}

export default function AuthPage({ initialMode }: AuthPageProps) {
  const navigate = useNavigate()
  const { loginWithCredentials, registerPatient, loginDemo, authError, clearAuthError } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [consentAccepted, setConsentAccepted] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const handleDemoLogin = async (role: 'patient' | 'clinician' | 'asha') => {
    const ok = await loginDemo(role)
    if (!ok) return
    if (role === 'asha') navigate('/asha/overview')
    else navigate(role === 'patient' ? '/patient/overview' : '/doctor/overview')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      if (initialMode === 'login') {
        const ok = await loginWithCredentials(email, password)
        if (ok) {
          if (email.includes('asha')) navigate('/asha/overview')
          else navigate(email.includes('doctor') ? '/doctor/overview' : '/patient/overview')
        }
      } else {
        const ok = await registerPatient(email, password, displayName, consentAccepted)
        if (ok) {
          navigate('/patient/overview')
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF4E9] bg-paper-grain text-[#25213F] flex flex-col">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-surface border border-[#E8DDD4] rounded-[24px] shadow-card p-6 sm:p-8">
            <div className="flex rounded-[12px] bg-[#EAE6FD] p-1 mb-6">
              <Link
                to="/login"
                onClick={() => clearAuthError()}
                className={`flex-1 py-2 rounded-[10px] text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  initialMode === 'login' ? 'bg-white text-[#25213F] shadow-sm' : 'text-[#524D6E]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Login</span>
              </Link>
              <Link
                to="/register"
                onClick={() => clearAuthError()}
                className={`flex-1 py-2 rounded-[10px] text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                  initialMode === 'register' ? 'bg-white text-[#25213F] shadow-sm' : 'text-[#524D6E]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Get Started</span>
              </Link>
            </div>

            <div className="mb-5">
              <h1 className="font-heading text-lg font-bold text-[#25213F]">
                {initialMode === 'login' ? 'Sign in to RESPONDA' : 'Create your patient account'}
              </h1>
              <p className="text-xs text-[#524D6E] mt-1">
                {initialMode === 'login'
                  ? 'Access your respiratory check-ins, Health Journey, or clinical workspace.'
                  : 'Begin your connected respiratory care journey with explicit consent controls.'}
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-[12px] bg-emergency/10 border border-emergency/25 text-xs text-emergency font-medium"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {initialMode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-[#25213F] mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm text-[#25213F] focus:outline-none focus:ring-2 focus:ring-[#7765E8]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[#25213F] mb-1.5">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm text-[#25213F] focus:outline-none focus:ring-2 focus:ring-[#7765E8]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[#25213F] mb-1.5">
                  Password {initialMode === 'register' && <span className="text-[#7E7899] font-normal">(min 8 chars)</span>}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={initialMode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm text-[#25213F] focus:outline-none focus:ring-2 focus:ring-[#7765E8]"
                />
              </div>

              {initialMode === 'register' && (
                <label className="flex items-start gap-2.5 text-2xs text-[#524D6E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-[#E8DDD4] text-[#7765E8] focus:ring-[#7765E8]"
                  />
                  <span>
                    I grant respiratory care coordination consent (revocable anytime from Profile).
                  </span>
                </label>
              )}

              <Button type="submit" variant="violet" className="w-full" disabled={submitting}>
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Authenticating...'
                    : initialMode === 'login'
                      ? 'Sign In Securely'
                      : 'Create Patient Account'}
                </span>
              </Button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#E8DDD4] space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7E7899] text-center">
                Or explore with a demonstration account
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <Button type="button" variant="secondary" size="sm" onClick={() => handleDemoLogin('patient')}>
                  <span>Demo Patient</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => handleDemoLogin('clinician')}>
                  <Stethoscope className="w-3.5 h-3.5 text-[#7765E8]" aria-hidden="true" />
                  <span>Demo Doctor</span>
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => handleDemoLogin('asha')}>
                  <HeartHandshake className="w-3.5 h-3.5 text-[#FF796D]" aria-hidden="true" />
                  <span>Demo ASHA</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter compact />
    </div>
  )
}
