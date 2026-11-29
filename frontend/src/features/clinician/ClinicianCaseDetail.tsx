import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Cpu,
  Image as ImageIcon,
  FileText,
  History,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'
import { JourneyStoryBar } from '@/components/story/JourneyStoryBar'
import { ClinicianCaseResponse, PriorityTier } from '@/types'

export default function ClinicianCaseDetail() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()

  const [caseData, setCaseData] = useState<ClinicianCaseResponse | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Review & Override form
  const [reviewNotes, setReviewNotes] = useState('')
  const [overrideTier, setOverrideTier] = useState<string>('')
  const [overrideReason, setOverrideReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  // Referral creation form
  const [refDestination, setRefDestination] = useState('')
  const [refNote, setRefNote] = useState('')
  const [creatingRef, setCreatingRef] = useState(false)
  const [refSuccess, setRefSuccess] = useState<string | null>(null)
  const [refError, setRefError] = useState<string | null>(null)

  const fetchDetail = async () => {
    if (!id || !user) return
    setLoading(true)
    setError(null)
    try {
      const resp = await apiFetch(`/api/v1/doctor/cases/${id}`)
      if (!resp.ok) {
        const err = await resp.json()
        throw new Error(err.detail || 'Failed to load case detail')
      }
      const data: ClinicianCaseResponse = await resp.json()
      setCaseData(data)

      // Fetch authorised private image stream as blob
      if (data.image_id) {
        const imgResp = await apiFetch(`/api/v1/images/${data.image_id}`)
        if (imgResp.ok) {
          const blob = await imgResp.blob()
          setImageUrl(URL.createObjectURL(blob))
        }
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDetail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user])

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!id || !user) return
    setSaving(true)
    setSaveError(null)
    setSaveSuccess(null)

    if (overrideTier && !overrideReason.trim()) {
      setSaveError('A written reason is required when overriding case priority.')
      setSaving(false)
      return
    }

    try {
      const payload: Record<string, any> = {
        review_notes: reviewNotes,
      }
      if (overrideTier) {
        payload.priority_override = overrideTier as PriorityTier
        payload.override_reason = overrideReason
      }

      const resp = await apiFetch(`/api/v1/cases/${id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!resp.ok) {
        const err = await resp.json()
        throw new Error(err.detail || 'Failed to save review')
      }

      setSaveSuccess('Review saved and audit log recorded.')
      setReviewNotes('')
      setOverrideTier('')
      setOverrideReason('')
      await fetchDetail()
    } catch (err: any) {
      setSaveError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleReferralSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!id || !user || !refDestination.trim()) return
    setCreatingRef(true)
    setRefError(null)
    setRefSuccess(null)
    try {
      const resp = await apiFetch(`/api/v1/cases/${id}/referrals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: refDestination.trim(),
          note: refNote.trim() || undefined,
        }),
      })
      if (!resp.ok) {
        const err = await resp.json()
        throw new Error(err.detail || 'Failed to create referral')
      }
      setRefSuccess('Referral created and visible in patient Health Journey.')
      setRefDestination('')
      setRefNote('')
      await fetchDetail()
    } catch (err: any) {
      setRefError(err.message)
    } finally {
      setCreatingRef(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-16 skeleton" />
        <div className="h-64 skeleton" />
      </div>
    )
  }

  if (error || !caseData) {
    return (
      <Card>
        <CardContent className="p-6 text-center space-y-4">
          <p className="text-xs font-semibold text-emergency">{error || 'Case not found'}</p>
          <Link to="/doctor/queue">
            <Button variant="outline" size="sm">Back to Queue</Button>
          </Link>
        </CardContent>
      </Card>
    )
  }

  const sortedScores = caseData.model_scores
    ? Object.entries(caseData.model_scores).sort((a, b) => b[1] - a[1])
    : []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/doctor/queue">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-1" />
              Queue
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-lg font-bold text-text-primary">
                Case #{caseData.id.slice(0, 8).toUpperCase()}
              </h1>
              <Badge
                variant={
                  caseData.priority_tier === 'EMERGENCY'
                    ? 'emergency'
                    : caseData.priority_tier === 'PRIORITY_REVIEW'
                    ? 'priority'
                    : caseData.priority_tier === 'MANUAL_REVIEW'
                    ? 'manual'
                    : 'routine'
                }
              >
                {caseData.priority_tier.replace('_', ' ')}
              </Badge>
              <Badge variant="outline">{caseData.case_status}</Badge>
            </div>
            <p className="text-2xs text-text-muted">
              {caseData.patient_display_name} • Submitted {new Date(caseData.created_at).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      <JourneyStoryBar activeStage={caseData.case_status === 'REFERRED' ? 6 : 5} compact />

      {/* Main Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left Column: Symptoms, Priority Reasons, Original X-ray */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <FileText className="w-4 h-4 text-primary-blue" />
                Patient Symptoms & Priority Rules
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {caseData.emergency_flags.length > 0 && (
                <div className="p-3 rounded-input bg-emergency/10 border border-emergency/20 text-emergency">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Emergency Warning Flags:
                  </p>
                  <p className="mt-1">{caseData.emergency_flags.join(', ')}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 bg-bg-base p-3.5 rounded-input border border-border">
                <div><span className="text-text-muted">Age group:</span> <strong>{caseData.symptoms?.age_group || 'N/A'}</strong></div>
                <div><span className="text-text-muted">Breathing:</span> <strong>{caseData.symptoms?.breathing_difficulty || 'None'}</strong></div>
                <div><span className="text-text-muted">Cough:</span> <strong>{caseData.symptoms?.cough ? 'Yes' : 'No'}</strong></div>
                <div><span className="text-text-muted">Fever:</span> <strong>{caseData.symptoms?.fever ? 'Yes' : 'No'}</strong></div>
                <div><span className="text-text-muted">Chest discomfort:</span> <strong>{caseData.symptoms?.chest_discomfort ? 'Yes' : 'No'}</strong></div>
                <div><span className="text-text-muted">Duration:</span> <strong>{caseData.symptoms?.duration || 'N/A'}</strong></div>
              </div>

              {caseData.symptoms?.relevant_history && (
                <p className="text-2xs text-text-secondary">
                  <strong>History / Notes:</strong> {caseData.symptoms.relevant_history}
                </p>
              )}

              <div className="space-y-1">
                <p className="text-2xs font-bold text-text-secondary uppercase">Matched Priority Reasons:</p>
                <ul className="list-disc list-inside text-2xs text-text-secondary space-y-0.5">
                  {caseData.priority_reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Authorised Original X-ray & Quality Gate */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <ImageIcon className="w-4 h-4 text-primary-blue" />
                  Uploaded Chest Image & Quality Gate
                </CardTitle>
                {caseData.quality_status && (
                  <Badge
                    variant={
                      caseData.quality_status === 'ACCEPTED'
                        ? 'routine'
                        : caseData.quality_status === 'REVIEW_REQUIRED'
                        ? 'manual'
                        : 'rejected'
                    }
                  >
                    {caseData.quality_status}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {imageUrl ? (
                <div className="bg-black rounded-input overflow-hidden flex items-center justify-center p-2">
                  <img
                    src={imageUrl}
                    alt="Authorised patient chest X-ray"
                    className="max-h-80 object-contain"
                  />
                </div>
              ) : (
                <div className="p-6 text-center bg-bg-base rounded-input border border-border text-xs text-text-muted">
                  No image attached to this case.
                </div>
              )}

              {caseData.quality_reasons.length > 0 && (
                <div className="text-2xs text-text-secondary bg-bg-base p-3 rounded-input border border-border">
                  <p className="font-bold text-text-primary mb-1">Technical Quality Checks:</p>
                  <ul className="list-disc list-inside space-y-0.5">
                    {caseData.quality_reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Clinician-Only AI Model Scores, Review Form & Audit Log */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Cpu className="w-4 h-4 text-teal-accent" />
                  Clinician-Only Model Scores
                </CardTitle>
                <Badge variant="outline">{caseData.analysis_state || 'NOT_APPLICABLE'}</Badge>
              </div>
              {caseData.model_name && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-[11px] font-semibold text-[#7765E8] hover:underline">
                    Technical model &amp; preprocessing details
                  </summary>
                  <p className="font-mono text-2xs text-[#524D6E] mt-1.5 p-2 rounded bg-[#FFF4E9] border border-[#E8DDD4]">
                    {caseData.model_name} (v{caseData.model_version}) • {caseData.preprocessing_version}
                  </p>
                </details>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Limitations Banner */}
              <div className="p-3.5 rounded-input bg-priority/10 border border-priority/25 text-2xs text-text-primary space-y-1">
                <p className="font-bold text-priority flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  Model Limitations & Uncertainty Notice
                </p>
                <p className="text-text-secondary leading-relaxed">
                  {caseData.model_limitations_notice}
                </p>
              </div>

              {sortedScores.length > 0 ? (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {sortedScores.map(([label, score]) => (
                    <div key={label} className="space-y-1">
                      <div className="flex justify-between text-2xs">
                        <span className="font-medium text-text-primary">{label}</span>
                        <span className="font-mono font-bold text-text-secondary">
                          {score.toFixed(4)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-soft-blue-grey rounded-chip overflow-hidden">
                        <div
                          className="h-full bg-primary-blue rounded-chip"
                          style={{ width: `${Math.min(100, Math.max(0, score * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-text-muted bg-bg-base p-4 rounded-input border border-border">
                  No model scores available (image not uploaded, rejected, or routed directly to manual review).
                </p>
              )}
            </CardContent>
          </Card>

          {/* Clinician Review & Priority Override Form */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Clinical Review & Priority Override</CardTitle>
              <CardDescription>
                Add clinical notes or override the rule-based priority tier (requires written reason).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                {saveError && (
                  <div className="p-3 rounded-input bg-emergency/10 border border-emergency/20 text-xs text-emergency font-medium">
                    {saveError}
                  </div>
                )}
                {saveSuccess && (
                  <div className="p-3 rounded-input bg-routine/10 border border-routine/20 text-xs text-routine font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    {saveSuccess}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-text-primary mb-1">Review Notes</label>
                  <textarea
                    required
                    rows={3}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Enter clinical assessment, follow-up guidance, or observations..."
                    className="w-full px-3 py-2 text-xs rounded-input border border-border focus:ring-2 focus:ring-primary-blue outline-none"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-text-primary mb-1">
                      Priority Override (Optional)
                    </label>
                    <select
                      value={overrideTier}
                      onChange={(e) => setOverrideTier(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-input border border-border bg-surface focus:ring-2 focus:ring-primary-blue outline-none"
                    >
                      <option value="">Keep current tier ({caseData.priority_tier})</option>
                      <option value="EMERGENCY">EMERGENCY</option>
                      <option value="PRIORITY_REVIEW">PRIORITY_REVIEW</option>
                      <option value="MANUAL_REVIEW">MANUAL_REVIEW</option>
                      <option value="ROUTINE">ROUTINE</option>
                    </select>
                  </div>

                  {overrideTier && (
                    <div>
                      <label className="block text-xs font-bold text-text-primary mb-1">
                        Override Reason (Required)
                      </label>
                      <input
                        type="text"
                        required
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Why is priority being changed?"
                        className="w-full px-3 py-2 text-xs rounded-input border border-border focus:ring-2 focus:ring-primary-blue outline-none"
                      />
                    </div>
                  )}
                </div>

                <Button type="submit" disabled={saving} className="w-full">
                  {saving ? 'Saving Review...' : 'Save Clinical Review'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Create Referral Action */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Create Specialist Referral</CardTitle>
              <CardDescription>
                Refer the patient for in-person clinical follow-up or imaging. Updates patient&apos;s Health Journey immediately.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleReferralSubmit} className="space-y-3">
                {refError && (
                  <div className="p-3 rounded-input bg-emergency/10 border border-emergency/20 text-xs text-emergency font-medium">
                    {refError}
                  </div>
                )}
                {refSuccess && (
                  <div className="p-3 rounded-input bg-routine/10 border border-routine/20 text-xs text-routine font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    {refSuccess}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-text-primary mb-1">Destination Clinic / Specialist</label>
                  <input
                    type="text"
                    required
                    value={refDestination}
                    onChange={(e) => setRefDestination(e.target.value)}
                    placeholder="e.g. City Respiratory & Pulmonology Outpatient"
                    className="w-full px-3 py-2 text-xs rounded-input border border-border focus:ring-2 focus:ring-primary-blue outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-text-primary mb-1">Referral Note (Optional)</label>
                  <input
                    type="text"
                    value={refNote}
                    onChange={(e) => setRefNote(e.target.value)}
                    placeholder="Instructions for appointment scheduling..."
                    className="w-full px-3 py-2 text-xs rounded-input border border-border focus:ring-2 focus:ring-primary-blue outline-none"
                  />
                </div>
                <Button type="submit" variant="teal" disabled={creatingRef} className="w-full">
                  {creatingRef ? 'Creating Referral...' : 'Create Referral'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Past Reviews & Audit History */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <History className="w-4 h-4 text-text-secondary" />
                Reviews & Audit History
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-2xs">
              {(caseData.reviews || []).length === 0 && (caseData.audit_history || []).length === 0 ? (
                <p className="text-text-muted">No clinical reviews or audit events recorded yet.</p>
              ) : (
                <>
                  {caseData.reviews?.map((rev) => (
                    <div key={rev.id} className="p-3 rounded-input bg-bg-base border border-border space-y-1">
                      <div className="flex justify-between font-semibold text-text-primary">
                        <span>Clinical Review</span>
                        <span className="text-text-muted">{new Date(rev.reviewed_at).toLocaleString()}</span>
                      </div>
                      <p className="text-text-secondary">{rev.review_notes}</p>
                      {rev.priority_override && (
                        <p className="text-priority font-semibold">
                          Override → {rev.priority_override} ({rev.override_reason})
                        </p>
                      )}
                    </div>
                  ))}
                  {caseData.audit_history?.map((aud) => (
                    <div key={aud.id} className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                      <span className="font-mono font-semibold text-text-primary">{aud.action}</span>
                      <span className="text-text-muted">{new Date(aud.timestamp).toLocaleString()}</span>
                    </div>
                  ))}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
