import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, ArrowRight } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'
import { ClinicianCaseResponse } from '@/types'

interface FlatReview {
  id: string
  caseId: string
  priorityTier: string
  reviewNotes: string
  priorityOverride?: string | null
  overrideReason?: string | null
  reviewedAt: string
}

export default function ClinicianReviewsPage() {
  const { user } = useAuth()
  const [reviews, setReviews] = useState<FlatReview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const resp = await apiFetch('/api/v1/doctor/queue')
        if (!resp.ok) throw new Error('Unable to load clinician reviews')
        const cases: ClinicianCaseResponse[] = await resp.json()
        const flat: FlatReview[] = []
        for (const c of cases) {
          for (const r of c.reviews || []) {
            flat.push({
              id: r.id,
              caseId: c.id,
              priorityTier: c.priority_tier,
              reviewNotes: r.review_notes,
              priorityOverride: r.priority_override,
              overrideReason: r.override_reason,
              reviewedAt: r.reviewed_at,
            })
          }
        }
        flat.sort((a, b) => new Date(b.reviewedAt).getTime() - new Date(a.reviewedAt).getTime())
        setReviews(flat)
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Unable to load reviews')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-lg font-bold text-text-primary">Clinical Reviews</h1>
        <p className="text-xs text-text-secondary">
          Recorded clinical assessments and priority overrides across your authorised cases.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-input bg-emergency/10 border border-emergency/20 text-xs text-emergency">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <FileText className="w-4 h-4 text-primary-blue" />
            Completed Reviews ({reviews.length})
          </CardTitle>
          <CardDescription>Ordered newest first.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="text-xs text-text-muted">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <p className="text-xs text-text-muted">
              No clinical reviews recorded yet. Open a case from the Case Queue to record a review.
            </p>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-4 rounded-input border border-border bg-bg-base flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-2xs font-bold text-text-primary">
                      Case #{rev.caseId.slice(0, 8)}
                    </span>
                    <Badge variant="outline">{rev.priorityTier}</Badge>
                    {rev.priorityOverride && (
                      <Badge variant="priority">Override → {rev.priorityOverride}</Badge>
                    )}
                    <span className="text-2xs text-text-muted">
                      {new Date(rev.reviewedAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-text-primary">{rev.reviewNotes || 'No notes provided.'}</p>
                  {rev.overrideReason && (
                    <p className="text-2xs text-priority font-medium">
                      Override reason: {rev.overrideReason}
                    </p>
                  )}
                </div>
                <Link to={`/doctor/cases/${rev.caseId}`}>
                  <Button variant="outline" size="sm" className="gap-1 shrink-0">
                    Open Case
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
