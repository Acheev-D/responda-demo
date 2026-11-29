import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  Activity,
  FileText,
  Image as ImageIcon,
  Stethoscope,
  Building2,
  Heart,
  ShieldCheck,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'
import { JourneyStoryBar } from '@/components/story/JourneyStoryBar'
import { JourneyEventResponse } from '@/types'

export default function HealthJourneyPage() {
  const { user } = useAuth()
  const [events, setEvents] = useState<JourneyEventResponse[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchJourney() {
      if (!user) {
        setLoading(false)
        return
      }
      try {
        const resp = await apiFetch('/api/v1/journey')
        if (resp.ok) {
          setEvents(await resp.json())
        }
      } catch (err) {
        console.error('Failed to load Health Journey:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchJourney()
  }, [user])

  const getIcon = (type: string) => {
    switch (type) {
      case 'symptom_checkin':
        return Activity
      case 'quality_result':
        return ImageIcon
      case 'analysis_status':
        return ShieldCheck
      case 'clinician_review':
        return Stethoscope
      case 'referral_update':
        return Building2
      case 'mood_checkin':
        return Heart
      default:
        return FileText
    }
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="font-heading text-xl font-bold text-text-primary">Your Health Journey</h1>
        <p className="text-xs text-text-muted mt-1">
          A chronological timeline of your recorded care events only. No diagnoses or future risk predictions are inferred.
        </p>
      </div>

      <JourneyStoryBar activeStage={6} compact />

      {loading ? (
        <div className="space-y-4">
          <div className="h-20 skeleton" />
          <div className="h-20 skeleton" />
          <div className="h-20 skeleton" />
        </div>
      ) : events.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Activity className="w-10 h-10 text-text-muted mx-auto mb-2 opacity-50" />
            <p className="text-xs font-semibold text-text-primary">No events recorded yet</p>
            <p className="text-2xs text-text-muted mt-1">
              Submit a respiratory check-in or MindSpace mood entry to begin your timeline.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="relative pl-6 space-y-5">
          {/* Timeline vertical line */}
          <motion.div
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            style={{ originY: 0 }}
            className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-border"
          />

          {events.map((ev, idx) => {
            const Icon = getIcon(ev.event_type)
            return (
              <motion.div
                key={ev.id}
                initial={{ opacity: 0, x: -12 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                className="relative"
              >
                {/* Node dot */}
                <div className="absolute -left-6 top-4 w-6 h-6 rounded-full bg-surface border-2 border-primary-blue flex items-center justify-center shadow-sm">
                  <Icon className="w-3 h-3 text-primary-blue" />
                </div>

                <Card>
                  <CardContent className="p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-heading text-xs font-bold text-text-primary">{ev.title}</h3>
                      {ev.status_badge && (
                        <Badge variant="secondary">{ev.status_badge.replace('_', ' ')}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">{ev.description}</p>
                    <p className="text-2xs text-text-muted">
                      {new Date(ev.timestamp).toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
