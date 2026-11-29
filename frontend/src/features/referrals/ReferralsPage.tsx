import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Building2, CheckCircle2, Clock, Calendar } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'
import { ReferralResponse, ReferralStatus } from '@/types'
import { CommunityReferralsPanel } from '@/features/clinician/CommunityReferralsPanel'

const REFERRAL_STEPS: ReferralStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'REFERRED',
  'APPOINTMENT_SCHEDULED',
  'COMPLETED',
  'CLOSED',
]

const FACILITY_JOURNEY = [
  'Local Clinic',
  'Primary Health Centre',
  'Community Health Centre',
  'District Hospital',
  'Specialist',
]

export default function ReferralsPage({ role = 'patient' }: { role?: 'patient' | 'clinician' }) {
  const { user } = useAuth()
  const [referrals, setReferrals] = useState<ReferralResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const fetchReferrals = async () => {
    if (!user) {
      setLoading(false)
      return
    }
    try {
      const resp = await apiFetch('/api/v1/referrals')
      if (resp.ok) {
        setReferrals(await resp.json())
      }
    } catch (err) {
      console.error('Failed to load referrals:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReferrals()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const handleStatusUpdate = async (refId: string, newStatus: ReferralStatus) => {
    if (!user) return
    setUpdatingId(refId)
    try {
      const resp = await apiFetch(`/api/v1/referrals/${refId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      if (resp.ok) {
        await fetchReferrals()
      }
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-xl font-bold text-text-primary">
          {role === 'clinician' ? 'Managed Referrals' : 'Your Referrals'}
        </h1>
        <p className="text-xs text-text-muted">
          Track specialist referrals and appointment updates from submission through completion.
        </p>
      </div>

      {/* Interactive 5-Tier Referral Pathway */}
      <div className="bg-surface border border-[#E6DFEE] rounded-[18px] p-4 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#7765E8]">
          Connected Referral Pathway
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {FACILITY_JOURNEY.map((stage, idx) => (
            <div
              key={stage}
              className={`p-2.5 rounded-[12px] border text-center text-xs font-semibold ${
                idx === 0
                  ? 'bg-[#25213F] text-white border-[#25213F]'
                  : 'bg-[#FFF4E9] text-[#25213F] border-[#E8DDD4]'
              }`}
            >
              <span className="block text-[10px] opacity-70">Stage {idx + 1}</span>
              <span>{stage}</span>
            </div>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-36 skeleton" />
          <div className="h-36 skeleton" />
        </div>
      ) : referrals.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Building2 className="w-10 h-10 text-text-muted mx-auto mb-2 opacity-50" />
            <p className="text-xs font-semibold text-text-primary">No referrals recorded yet</p>
            <p className="text-2xs text-text-muted mt-1">
              {role === 'clinician'
                ? 'Create a referral from any Case Detail screen.'
                : 'If your clinician creates a referral after reviewing your case, it will appear here.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {referrals.map((ref) => {
            const currentIdx = REFERRAL_STEPS.indexOf(ref.status)
            return (
              <Card key={ref.id}>
                <CardHeader>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-sm">{ref.destination}</CardTitle>
                        <Badge variant="default">{ref.status.replace('_', ' ')}</Badge>
                      </div>
                      <CardDescription className="font-mono text-2xs mt-1">
                        REF #{ref.id.slice(0, 8).toUpperCase()} • CASE #{ref.case_id.slice(0, 8).toUpperCase()}
                      </CardDescription>
                    </div>
                    <span className="text-2xs text-text-muted flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Updated {new Date(ref.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  {/* Animated Referral Stepper */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {REFERRAL_STEPS.map((stepName, idx) => {
                      const done = idx <= currentIdx
                      return (
                        <motion.div
                          key={stepName}
                          initial={{ opacity: 0.6 }}
                          animate={{ opacity: 1 }}
                          className={`p-2 rounded-input border text-center transition-colors ${
                            done
                              ? 'bg-primary-blue/10 border-primary-blue text-primary-blue'
                              : 'bg-bg-base border-border text-text-muted'
                          }`}
                        >
                          <div className="flex justify-center mb-1">
                            <CheckCircle2 className={`w-4 h-4 ${done ? 'text-primary-blue' : 'text-border'}`} />
                          </div>
                          <p className="text-[11px] font-semibold leading-tight">
                            {stepName.replace('_', ' ')}
                          </p>
                        </motion.div>
                      )
                    })}
                  </div>

                  {/* Clinician Quick Status Update */}
                  {role === 'clinician' && ref.status !== 'CLOSED' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
                      <span className="text-2xs font-semibold text-text-secondary mr-2">Update Status:</span>
                      {REFERRAL_STEPS.filter((s) => s !== ref.status).map((nextStatus) => (
                        <Button
                          key={nextStatus}
                          variant="outline"
                          size="sm"
                          disabled={updatingId === ref.id}
                          onClick={() => handleStatusUpdate(ref.id, nextStatus)}
                        >
                          {nextStatus.replace('_', ' ')}
                        </Button>
                      ))}
                    </div>
                  )}

                  {/* Event History */}
                  <div className="bg-bg-base p-3.5 rounded-input border border-border space-y-2">
                    <p className="text-2xs font-bold text-text-primary uppercase">Referral Timeline</p>
                    {ref.events.map((ev) => (
                      <div key={ev.id} className="flex flex-col sm:flex-row sm:items-center justify-between text-2xs py-1 border-b border-border last:border-0">
                        <div>
                          <span className="font-semibold text-text-primary">{ev.status.replace('_', ' ')}</span>
                          {ev.note && <span className="text-text-secondary"> — {ev.note}</span>}
                        </div>
                        <span className="text-text-muted flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(ev.event_time).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {role === 'clinician' && <CommunityReferralsPanel />}
    </div>
  )
}
