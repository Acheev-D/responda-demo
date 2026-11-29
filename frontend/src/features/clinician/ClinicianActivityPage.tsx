import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'
import { AuditLogResponse } from '@/types'

export default function ClinicianActivityPage() {
  const { user } = useAuth()
  const [logs, setLogs] = useState<AuditLogResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const resp = await apiFetch('/api/v1/doctor/activity')
        if (!resp.ok) throw new Error('Unable to load clinician activity feed')
        setLogs(await resp.json())
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Unable to load activity feed')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-lg font-bold text-text-primary">Clinician Activity &amp; Audit Feed</h1>
        <p className="text-xs text-text-secondary">
          Tamper-evident audit events for your clinical reviews, priority overrides, and assigned cases.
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
            <ShieldCheck className="w-4 h-4 text-teal-accent" />
            Recent Audit Events ({logs.length})
          </CardTitle>
          <CardDescription>Scoped strictly to your clinician account and assigned cases.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {loading ? (
            <p className="text-xs text-text-muted">Loading activity feed...</p>
          ) : logs.length === 0 ? (
            <p className="text-xs text-text-muted">No audit events recorded yet.</p>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-input border border-border bg-bg-base flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="font-mono">{log.action}</Badge>
                  <span className="text-text-secondary font-mono text-2xs">
                    {log.resource_type}:{log.resource_id.slice(0, 8)}
                  </span>
                </div>
                <span className="text-2xs text-text-muted">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
