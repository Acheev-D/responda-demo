import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  Heart,
  PlusCircle,
  Clock,
  AlertTriangle,
  FileText,
  ChevronRight,
  ShieldCheck,
  Compass,
  Calendar,
  Sparkles,
  PhoneCall,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'
import { JourneyStoryBar } from '@/components/story/JourneyStoryBar'
import { PatientCaseResponse } from '@/types'

interface OverviewSummary {
  counts: {
    total_cases: number
    symptom_assessments: number
    pending_reports: number
    upcoming_appointments: number
    active_referrals: number
    emergency_contacts: number
  }
  recent_assessments: Array<{
    id: string
    category: string
    risk_level: string
    duration: string
    created_at: string
  }>
  upcoming_appointments: Array<{
    id: string
    clinician_name: string
    appointment_date: string
    time_slot: string
    status: string
  }>
}

export default function PatientDashboard() {
  const { user } = useAuth()
  const [cases, setCases] = useState<PatientCaseResponse[]>([])
  const [overview, setOverview] = useState<OverviewSummary | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    async function fetchCases() {
      if (!user) {
        setLoading(false)
        return
      }
      try {
        const [casesResp, ovResp] = await Promise.all([
          apiFetch('/api/v1/cases'),
          apiFetch('/api/v1/patient/overview'),
        ])
        if (casesResp.ok) {
          const data = await casesResp.json()
          setCases(data)
        }
        if (ovResp.ok) {
          setOverview(await ovResp.json())
        }
      } catch (err) {
        console.error('Failed to load patient dashboard:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchCases()
  }, [user])

  const getTierBadge = (tier: string) => {
    switch (tier) {
      case 'EMERGENCY':
        return <Badge variant="emergency">Emergency</Badge>
      case 'PRIORITY_REVIEW':
        return <Badge variant="priority">Priority Review</Badge>
      case 'MANUAL_REVIEW':
        return <Badge variant="manual">Manual Review</Badge>
      default:
        return <Badge variant="routine">Routine</Badge>
    }
  }

  return (
    <div className="space-y-6">
      {/* ── Focused Welcome Banner ── */}
      <div className="relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#25213F] text-white p-6 sm:p-7 rounded-[22px] shadow-card">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold text-[#FFE5DA]">
            {cases.length > 0 ? `Latest: ${cases[0].analysis_status_display || cases[0].case_status}` : 'Ready when you are'}
          </span>
          <h1 className="font-heading text-xl font-bold text-white">
            Welcome back, {user?.display_name || 'Patient'}.
          </h1>
          <p className="text-xs text-[#EAE6FD]/85 max-w-xl">
            {cases.length > 0
              ? `You have ${cases.length} recorded respiratory check-in${cases.length === 1 ? '' : 's'}. Review your timeline or start a new check.`
              : 'Start a guided respiratory check-in and upload an optional chest X-ray for clinician review.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link to="/patient/assistant">
            <Button variant="violet" className="gap-2 shadow-card">
              <Sparkles className="w-4 h-4" />
              <span>Smart Symptom Assistant</span>
            </Button>
          </Link>
          <Link to="/patient/respiratory">
            <Button variant="coral" className="gap-2 shadow-card">
              <PlusCircle className="w-4 h-4" />
              <span>{cases.length > 0 ? 'X-Ray Check-in' : 'Start Health Check'}</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* ── Connected 6-Stage Journey ── */}
      <JourneyStoryBar activeStage={cases.length > 0 ? 6 : 1} compact />

      {/* ── Summary Stats Grid ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Symptom Assessments</CardDescription>
            <CardTitle className="text-2xl font-bold text-[#7765E8]">
              {(overview?.counts.symptom_assessments ?? 0) + cases.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xs text-text-muted">Guided &amp; X-ray check-ins</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Reports</CardDescription>
            <CardTitle className="text-2xl font-bold text-[#25213F]">
              {overview?.counts.pending_reports ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xs text-text-muted">Awaiting clinician review</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Upcoming Appointments</CardDescription>
            <CardTitle className="text-2xl font-bold text-[#7765E8]">
              {overview?.counts.upcoming_appointments ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link to="/patient/appointments" className="text-2xs text-[#7765E8] font-semibold hover:underline">
              Manage schedule →
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Referrals</CardDescription>
            <CardTitle className="text-2xl font-bold text-[#FF796D]">
              {overview?.counts.active_referrals ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link to="/patient/referrals" className="text-2xs text-[#25213F] font-semibold hover:underline">
              Track referral journey →
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* ── Recent Assessments & Upcoming Appointments ── */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Recent Smart Assessments</CardTitle>
              <CardDescription>Skin, eye, wound, respiratory &amp; general</CardDescription>
            </div>
            <Link to="/patient/records" className="text-xs font-semibold text-[#7765E8] hover:underline">
              All Records →
            </Link>
          </CardHeader>
          <CardContent>
            {!overview?.recent_assessments?.length ? (
              <p className="text-xs text-text-muted py-2">
                No guided assessments yet. Try the Smart Symptom Assistant above.
              </p>
            ) : (
              <div className="space-y-2">
                {overview.recent_assessments.map((a) => (
                  <div key={a.id} className="p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4] flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold capitalize text-[#25213F]">{a.category}</span>
                      <span className="text-text-muted ml-2">• {a.duration}</span>
                    </div>
                    <Badge variant={a.risk_level === 'HIGH_RISK' ? 'emergency' : a.risk_level === 'MODERATE_RISK' ? 'priority' : 'routine'}>
                      {a.risk_level.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Upcoming Appointments</CardTitle>
              <CardDescription>Clinician consultations &amp; follow-ups</CardDescription>
            </div>
            <Link to="/patient/appointments" className="text-xs font-semibold text-[#7765E8] hover:underline">
              Book / Manage →
            </Link>
          </CardHeader>
          <CardContent>
            {!overview?.upcoming_appointments?.length ? (
              <p className="text-xs text-text-muted py-2">
                No upcoming appointments. Request a consultation anytime.
              </p>
            ) : (
              <div className="space-y-2">
                {overview.upcoming_appointments.map((ap) => (
                  <div key={ap.id} className="p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4] flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-[#25213F] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#7765E8]" />
                        <span>{ap.clinician_name}</span>
                      </p>
                      <p className="text-text-muted">{ap.appointment_date} • {ap.time_slot}</p>
                    </div>
                    <Badge variant="outline">{ap.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Secondary Quick Access (MindSpace, Emergency Assistance, Profile) ── */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Link to="/patient/mindspace" className="p-4 rounded-[18px] bg-[#EAE6FD]/60 border border-[#7765E8]/25 hover:border-[#7765E8] transition-colors flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#25213F]">MindSpace</p>
            <p className="text-[11px] text-[#524D6E]">Guided breathing &amp; private check-in</p>
          </div>
          <Compass className="w-5 h-5 text-[#7765E8] shrink-0" aria-hidden="true" />
        </Link>
        <div className="p-4 rounded-[18px] bg-[#FFE5DA]/70 border border-[#FF796D]/40 flex items-center justify-between gap-3">
          <Link to="/emergency" className="flex-1">
            <p className="text-xs font-bold text-emergency">Emergency Assistance</p>
            <p className="text-[11px] text-[#524D6E]">Nearby hospitals &amp; guidance</p>
          </Link>
          <a
            href="tel:112"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FF796D] text-white text-[11px] font-bold shrink-0"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>112</span>
          </a>
        </div>
        <Link to="/patient/profile" className="p-4 rounded-[18px] bg-surface border border-[#E8DDD4] hover:border-[#7765E8] transition-colors flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#25213F]">Profile &amp; Contacts</p>
            <p className="text-[11px] text-[#524D6E]">Consent, medical profile &amp; contacts</p>
          </div>
          <ShieldCheck className="w-5 h-5 text-[#25213F] shrink-0" aria-hidden="true" />
        </Link>
      </div>

      {/* ── Active Cases History ── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Your Health Check-in History</CardTitle>
              <CardDescription>
                Cases submitted to clinicians. AI scores are clinician-only per responsible AI principles.
              </CardDescription>
            </div>
            <Link to="/patient/respiratory">
              <Button variant="outline" size="sm">New Submission</Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3 py-4">
              <div className="h-12 skeleton" />
              <div className="h-12 skeleton" />
            </div>
          ) : cases.length === 0 ? (
            <div className="text-center py-10 bg-bg-base rounded-input border border-border">
              <Heart className="w-10 h-10 text-text-muted mx-auto mb-2 opacity-50" />
              <p className="text-xs font-semibold text-text-primary mb-1">No check-ins recorded yet</p>
              <p className="text-2xs text-text-muted max-w-sm mx-auto mb-4">
                Record your symptoms and optionally attach a chest X-ray to initiate clinician review.
              </p>
              <Link to="/patient/respiratory">
                <Button size="sm">Start your first check-in</Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {cases.map((c) => (
                <div
                  key={c.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-soft-blue-grey/40 px-2 rounded-input transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-2xs font-bold text-text-primary">
                        CASE #{c.id.slice(0, 8).toUpperCase()}
                      </span>
                      {getTierBadge(c.priority_tier)}
                      <span className="text-2xs text-text-muted">
                        • {new Date(c.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary">
                      Symptoms: {c.symptoms?.cough ? 'Cough' : 'No cough'}, Breathing: {c.symptoms?.breathing_difficulty || 'None'}, Duration: {c.symptoms?.duration || 'N/A'}
                    </p>
                    <p className="text-2xs text-text-muted">
                      Status: <strong className="text-text-primary">{c.analysis_status_display}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <Link to="/patient/journey">
                      <Button variant="ghost" size="sm" className="text-2xs gap-1">
                        <span>View Journey</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
