import { useEffect, useState } from 'react'
import { CheckCircle2, Clock, AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api'
import { useLanguage } from '@/lib/i18n'

export interface CommunityReferralItem {
  id: string
  assessment_id: string
  patient_name: string
  originating_asha_id: string
  assigned_clinician_id: string | null
  urgency_tier: string
  summary: string
  recommended_facility: string
  status: string
  clinician_feedback: string | null
  follow_up_date: string | null
  condition: string | null
  has_photo: boolean
  urgency_reasons: string[]
  created_at: string
  updated_at: string
}

export default function AshaReferralsPage() {
  const { t } = useLanguage()
  const [referrals, setReferrals] = useState<CommunityReferralItem[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const loadReferrals = async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/v1/community/referrals')
      if (res.ok) {
        const data = await res.json()
        setReferrals(data)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadReferrals()
  }, [])

  const updateStatus = async (id: string, status: string) => {
    setUpdatingId(id)
    try {
      const res = await apiFetch(`/api/v1/community/referrals/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (res.ok) {
        await loadReferrals()
      }
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#25213F]">
            {t('Community Referrals', 'सामुदायिक रेफरल')}
          </h1>
          <p className="text-xs text-[#524D6E]">
            {t(
              'Track closed-loop status, clinician review notes, and patient follow-ups.',
              'रोगी की रेफरल स्थिति, डॉक्टर की सलाह और फॉलो-अप ट्रैक करें।',
            )}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadReferrals}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          <span>{t('Refresh', 'रीफ्रेश')}</span>
        </Button>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-[#524D6E]">{t('Loading referrals...', 'रेफरल लोड हो रहे हैं...')}</div>
      ) : referrals.length === 0 ? (
        <div className="bg-surface border border-[#E6DFEE] rounded-[20px] p-8 text-center text-sm text-[#524D6E]">
          {t('No community referrals created yet.', 'अभी तक कोई सामुदायिक रेफरल नहीं बनाया गया है।')}
        </div>
      ) : (
        <div className="space-y-3">
          {referrals.map((ref) => (
            <div key={ref.id} className="bg-surface border border-[#E6DFEE] rounded-[18px] p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-heading text-base font-bold text-[#25213F]">{ref.patient_name}</h2>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        ref.urgency_tier === 'EMERGENCY'
                          ? 'bg-red-100 text-red-700'
                          : ref.urgency_tier === 'URGENT'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {ref.urgency_tier}
                    </span>
                  </div>
                  <p className="text-xs text-[#524D6E] mt-0.5 capitalize">
                    {ref.condition || 'community'} • {ref.recommended_facility || 'Nearest PHC/CHC'}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EAE4FF] text-[#25213F] capitalize">
                  {ref.status === 'COMPLETED' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : ref.urgency_tier === 'EMERGENCY' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-[#7765E8]" />
                  )}
                  <span>{ref.status.replace(/_/g, ' ')}</span>
                </span>
              </div>

              {ref.clinician_feedback && (
                <div className="p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4] text-xs text-[#25213F]">
                  <strong>{t('Clinician Feedback', 'डॉक्टर की सलाह')}:</strong> {ref.clinician_feedback}
                </div>
              )}

              {ref.follow_up_date && (
                <p className="text-xs text-[#524D6E]">
                  <strong>{t('Follow-up Date', 'फॉलो-अप तिथि')}:</strong> {ref.follow_up_date}
                </p>
              )}

              {ref.status !== 'COMPLETED' && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {ref.status !== 'VISIT_RECORDED' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={updatingId === ref.id}
                      onClick={() => updateStatus(ref.id, 'VISIT_RECORDED')}
                    >
                      {t('Mark Patient Visited', 'रोगी केंद्र पहुंच गया')}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={updatingId === ref.id}
                    onClick={() => updateStatus(ref.id, 'COMPLETED')}
                  >
                    {t('Mark Follow-up Complete', 'फॉलो-अप पूर्ण')}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
