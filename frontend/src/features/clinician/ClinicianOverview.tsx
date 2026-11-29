import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  AlertTriangle,
  Clock,
  Eye,
  CheckCircle2,
  ListOrdered,
  Stethoscope,
  ArrowRight,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'
import { JourneyStoryBar } from '@/components/story/JourneyStoryBar'
import { ClinicianCaseResponse, ClinicianStatsResponse } from '@/types'

export default function ClinicianOverview() {
  const { user } = useAuth()
  const [stats, setStats] = useState<ClinicianStatsResponse | null>(null)
  const [recentCases, setRecentCases] = useState<ClinicianCaseResponse[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadData() {
      if (!user) {
        setLoading(false)
        return
      }
      try {
        const [statsResp, queueResp] = await Promise.all([
          apiFetch('/api/v1/doctor/stats'),
          apiFetch('/api/v1/doctor/queue'),
        ])
        if (statsResp.ok) setStats(await statsResp.json())
        if (queueResp.ok) {
          const q = await queueResp.json()
          setRecentCases(q.slice(0, 5))
        }
      } catch (err) {
        console.error('Failed to load clinician overview:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [user])

  const kpis = [
    { label: 'Total Assigned', value: stats?.total_assigned ?? 0, color: 'text-primary-blue', bg: 'bg-primary-blue/10', icon: Stethoscope },
    { label: 'Emergency', value: stats?.emergency ?? 0, color: 'text-emergency', bg: 'bg-emergency/10', icon: AlertTriangle },
    { label: 'Priority Review', value: stats?.priority_review ?? 0, color: 'text-priority', bg: 'bg-priority/10', icon: Clock },
    { label: 'Manual Review', value: stats?.manual_review ?? 0, color: 'text-manual-review', bg: 'bg-manual-review/10', icon: Eye },
    { label: 'Routine', value: stats?.routine ?? 0, color: 'text-routine', bg: 'bg-routine/10', icon: CheckCircle2 },
    { label: 'Pending Referrals', value: stats?.pending_referrals ?? 0, color: 'text-teal-accent', bg: 'bg-teal-accent/10', icon: ListOrdered },
  ]

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#292344] via-[#342C57] to-[#292344] text-white p-6 sm:p-7 rounded-[22px] border border-[#8065E8]/35 shadow-card">
        <div
          className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-[#91C8F5]/20 blur-2xl pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative z-10">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold text-[#A8D8F0] mb-2">
            Your clinical workspace.
          </span>
          <h1 className="font-heading text-xl font-bold text-white mb-1">
            {user?.display_name || 'Clinician Workspace'}
          </h1>
          <p className="text-xs text-[#EAE6FD]/85">
            Rule-based triage queue, fail-closed image quality checks, and clinician-only model telemetry.
          </p>
        </div>
        <Link to="/doctor/queue" className="relative z-10 shrink-0">
          <Button variant="coral" className="gap-2">
            <span>Open Case Queue</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      </div>

      {/* Connected 6-Stage Journey */}
      <JourneyStoryBar activeStage={5} compact />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.05 }}
            >
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className={`w-8 h-8 rounded-input ${kpi.bg} flex items-center justify-center`}>
                      <Icon className={`w-4 h-4 ${kpi.color}`} />
                    </div>
                  </div>
                  <p className={`font-mono text-2xl font-bold ${kpi.color}`}>
                    {loading ? '—' : kpi.value}
                  </p>
                  <p className="text-2xs font-medium text-text-muted mt-0.5">{kpi.label}</p>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {/* Recent Priority Cases */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Top Priority Cases</CardTitle>
              <CardDescription>
                Ordered by explicit draft rules (highest tier first, oldest first inside a tier).
              </CardDescription>
            </div>
            <Link to="/doctor/queue">
              <Button variant="outline" size="sm">View All</Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              <div className="h-12 skeleton" />
              <div className="h-12 skeleton" />
            </div>
          ) : recentCases.length === 0 ? (
            <div className="text-center py-8 bg-bg-base rounded-input border border-border">
              <p className="text-xs font-semibold text-text-primary">No active cases in queue</p>
              <p className="text-2xs text-text-muted mt-1">
                Patient submissions with active consent will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentCases.map((c) => (
                <div
                  key={c.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-2xs font-bold text-text-primary">
                        #{c.id.slice(0, 8).toUpperCase()}
                      </span>
                      <Badge
                        variant={
                          c.priority_tier === 'EMERGENCY'
                            ? 'emergency'
                            : c.priority_tier === 'PRIORITY_REVIEW'
                            ? 'priority'
                            : c.priority_tier === 'MANUAL_REVIEW'
                            ? 'manual'
                            : 'routine'
                        }
                      >
                        {c.priority_tier.replace('_', ' ')}
                      </Badge>
                      <span className="text-xs font-medium text-text-primary">
                        {c.patient_display_name || 'Patient'}
                      </span>
                    </div>
                    <p className="text-2xs text-text-muted mt-1">
                      {c.priority_reasons[0] || 'Routine submission'}
                    </p>
                  </div>
                  <Link to={`/doctor/cases/${c.id}`}>
                    <Button variant="outline" size="sm">Review Case</Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
