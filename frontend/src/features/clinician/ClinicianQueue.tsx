import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Search, ArrowRight, Image as ImageIcon, Cpu } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'
import { ClinicianCaseResponse, PriorityTier } from '@/types'

const TIER_FILTERS: Array<{ label: string; value: 'ALL' | PriorityTier }> = [
  { label: 'All Cases', value: 'ALL' },
  { label: 'Emergency', value: 'EMERGENCY' },
  { label: 'Priority Review', value: 'PRIORITY_REVIEW' },
  { label: 'Manual Review', value: 'MANUAL_REVIEW' },
  { label: 'Routine', value: 'ROUTINE' },
]

export default function ClinicianQueue() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [cases, setCases] = useState<ClinicianCaseResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [tierFilter, setTierFilter] = useState<'ALL' | PriorityTier>('ALL')
  const [search, setSearch] = useState('')

  useEffect(() => {
    async function fetchQueue() {
      if (!user) {
        setLoading(false)
        return
      }
      try {
        const resp = await apiFetch('/api/v1/doctor/queue')
        if (resp.ok) {
          setCases(await resp.json())
        }
      } catch (err) {
        console.error('Failed to load queue:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchQueue()
  }, [user])

  const handleOpenCase = async (c: ClinicianCaseResponse) => {
    if (!c.assigned_clinician_id) {
      setClaimingId(c.id)
      try {
        const resp = await apiFetch(`/api/v1/doctor/cases/${c.id}/assign`, { method: 'POST' })
        if (!resp.ok) return
      } finally {
        setClaimingId(null)
      }
    }
    navigate(`/doctor/cases/${c.id}`)
  }

  const filtered = cases.filter((c) => {
    if (tierFilter !== 'ALL' && c.priority_tier !== tierFilter) return false
    if (search.trim()) {
      const q = search.toLowerCase()
      return (
        c.id.toLowerCase().includes(q) ||
        (c.patient_display_name || '').toLowerCase().includes(q)
      )
    }
    return true
  })

  const getTierBadge = (tier: PriorityTier) => {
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-xl font-bold text-text-primary">Clinical Case Queue</h1>
          <p className="text-xs text-text-muted">
            Priority is strictly rule-based. AI scores never lower a patient&apos;s priority tier.
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {TIER_FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => setTierFilter(f.value)}
                className={`px-3 py-1.5 rounded-chip text-2xs font-semibold border transition-colors ${
                  tierFilter === f.value
                    ? 'bg-primary-blue text-white border-primary-blue'
                    : 'bg-bg-base text-text-secondary border-border hover:bg-soft-blue-grey'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search case ref or patient..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-input border border-border bg-bg-base focus:ring-2 focus:ring-primary-blue outline-none"
            />
          </div>
        </CardContent>
      </Card>

      {/* Queue List */}
      <Card>
        <CardHeader>
          <CardTitle>Queue ({filtered.length})</CardTitle>
          <CardDescription>Click any case to inspect symptoms, X-ray, quality checks, and model scores.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <div className="h-16 skeleton" />
              <div className="h-16 skeleton" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 bg-bg-base rounded-input border border-border">
              <p className="text-xs font-semibold text-text-primary">No matching cases found</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((c) => (
                <motion.div
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-card border border-border bg-bg-base hover:bg-soft-blue-grey/40 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-text-primary">
                        #{c.id.slice(0, 8).toUpperCase()}
                      </span>
                      {getTierBadge(c.priority_tier)}
                      <Badge variant="outline">{c.case_status}</Badge>
                      <span className="text-xs font-semibold text-text-primary">
                        {c.patient_display_name || 'Patient'}
                      </span>
                      <span className="text-2xs text-text-muted">
                        • Age: {c.symptoms?.age_group || 'N/A'} • {new Date(c.created_at).toLocaleString()}
                      </span>
                    </div>

                    <p className="text-2xs text-text-secondary">
                      <strong>Reasons:</strong> {c.priority_reasons.join(' | ')}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-2xs text-text-muted pt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5" />
                        Image: <strong>{c.quality_status || 'None'}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Cpu className="w-3.5 h-3.5" />
                        AI: <strong>{c.analysis_state || 'NOT_APPLICABLE'}</strong>
                      </span>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    className="gap-1.5 w-full lg:w-auto shrink-0"
                    disabled={claimingId === c.id}
                    onClick={() => handleOpenCase(c)}
                  >
                    <span>
                      {claimingId === c.id
                        ? 'Claiming...'
                        : c.assigned_clinician_id
                          ? 'Inspect Case'
                          : 'Claim & Inspect'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
