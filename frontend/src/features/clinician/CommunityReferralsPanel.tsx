import { useEffect, useState } from 'react'
import { HeartHandshake, Image as ImageIcon, CheckCircle2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { apiFetch } from '@/lib/api'
import { CommunityReferralItem } from '@/features/asha/AshaReferralsPage'

export function CommunityReferralsPanel() {
  const [items, setItems] = useState<CommunityReferralItem[]>([])
  const [loading, setLoading] = useState(true)
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({})
  const [savingId, setSavingId] = useState<string | null>(null)
  const [previewPhotoId, setPreviewPhotoId] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/v1/community/referrals')
      if (res.ok) {
        setItems(await res.json())
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleClaim = async (id: string) => {
    setSavingId(id)
    try {
      const res = await apiFetch(`/api/v1/community/referrals/${id}/claim`, { method: 'POST' })
      if (res.ok) await load()
    } finally {
      setSavingId(null)
    }
  }

  const handleSendFeedback = async (id: string, status: string) => {
    setSavingId(id)
    try {
      const res = await apiFetch(`/api/v1/community/referrals/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          clinician_feedback: feedbackMap[id] || undefined,
        }),
      })
      if (res.ok) {
        await load()
      }
    } finally {
      setSavingId(null)
    }
  }

  return (
    <Card className="border-[#E6DFEE] rounded-[20px]">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <HeartHandshake className="w-5 h-5 text-[#FF796D]" />
            <span>Community Care Referrals (ASHA Triage)</span>
          </CardTitle>
          <CardDescription>
            Claim rural ASHA referrals, inspect consented photographs, and send follow-up instructions.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          <span>Refresh</span>
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <p className="text-xs text-[#524D6E]">Loading community referrals...</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-[#524D6E]">No community care referrals in queue yet.</p>
        ) : (
          items.map((ref) => (
            <div key={ref.id} className="p-4 rounded-[16px] bg-[#FFF9F3] border border-[#E6DFEE] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-bold text-sm text-[#25213F]">{ref.patient_name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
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
                  <p className="text-xs text-[#524D6E] capitalize mt-0.5">
                    {ref.condition || 'community'} • {ref.recommended_facility || 'Nearest PHC/CHC'} • Status:{' '}
                    <strong>{ref.status.replace(/_/g, ' ')}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {!ref.assigned_clinician_id && (
                    <Button
                      size="sm"
                      variant="violet"
                      disabled={savingId === ref.id}
                      onClick={() => handleClaim(ref.id)}
                    >
                      Claim Referral
                    </Button>
                  )}
                  {ref.has_photo && ref.assigned_clinician_id && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setPreviewPhotoId((prev) => (prev === ref.assessment_id ? null : ref.assessment_id))
                      }
                    >
                      <ImageIcon className="w-3.5 h-3.5 mr-1" />
                      <span>{previewPhotoId === ref.assessment_id ? 'Hide Photo' : 'View Photo'}</span>
                    </Button>
                  )}
                </div>
              </div>

              {previewPhotoId === ref.assessment_id && (
                <div className="rounded-[12px] overflow-hidden border border-[#E6DFEE] bg-white p-2">
                  <img
                    src={`/api/v1/community/images/${ref.assessment_id}`}
                    alt="Consented community referral documentation"
                    className="max-h-64 mx-auto object-contain rounded"
                  />
                  <p className="text-[11px] text-[#524D6E] text-center mt-1">
                    Supporting community documentation only — not an AI diagnostic image.
                  </p>
                </div>
              )}

              {ref.assigned_clinician_id && (
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={2}
                    placeholder="Enter clinical guidance / follow-up note for the ASHA worker..."
                    value={feedbackMap[ref.id] ?? ref.clinician_feedback ?? ''}
                    onChange={(e) => setFeedbackMap((prev) => ({ ...prev, [ref.id]: e.target.value }))}
                    className="w-full px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-white text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={savingId === ref.id}
                      onClick={() => handleSendFeedback(ref.id, 'FOLLOW_UP_REQUIRED')}
                    >
                      Save Guidance
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={savingId === ref.id}
                      onClick={() => handleSendFeedback(ref.id, 'COMPLETED')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                      <span>Mark Reviewed / Closed</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
