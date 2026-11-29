import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import {
  addSyncHistory,
  CommunityProtocol,
  deleteOfflinePhoto,
  FALLBACK_PROTOCOLS,
  getCachedProtocols,
  getOfflineAssessments,
  getOfflinePhoto,
  OfflineAssessmentDraft,
  saveOfflineAssessment,
  saveProtocolsToCache,
} from '@/lib/offlineDb'

interface OfflineContextValue {
  isOnline: boolean
  pendingCount: number
  isSyncing: boolean
  lastSyncedAt: string | null
  protocols: CommunityProtocol[]
  refreshQueueCount: () => Promise<void>
  syncPendingNow: () => Promise<{ synced: number; failed: number }>
}

const OfflineContext = createContext<OfflineContextValue | null>(null)

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [pendingCount, setPendingCount] = useState(0)
  const [isSyncing, setIsSyncing] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [protocols, setProtocols] = useState<CommunityProtocol[]>(FALLBACK_PROTOCOLS)

  const refreshQueueCount = useCallback(async () => {
    try {
      const items = await getOfflineAssessments()
      const pending = items.filter((d) => d.sync_status === 'pending' || d.sync_status === 'failed')
      setPendingCount(pending.length)
    } catch {
      // IndexedDB unavailable in private mode fallback
    }
  }, [])

  const loadProtocols = useCallback(async () => {
    try {
      const cached = await getCachedProtocols()
      if (cached.length > 0) setProtocols(cached)
    } catch {
      // ignore
    }
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      try {
        const res = await apiFetch('/api/v1/community/protocols')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data.protocols) && data.protocols.length > 0) {
            setProtocols(data.protocols)
            await saveProtocolsToCache(data.protocols)
          }
        }
      } catch {
        // stay on cached/fallback protocols
      }
    }
  }, [])

  const syncOneDraft = async (draft: OfflineAssessmentDraft): Promise<boolean> => {
    try {
      await saveOfflineAssessment({ ...draft, sync_status: 'syncing', sync_error: undefined })

      // 1. Create or reuse community patient record
      const ageNum = draft.age ?? 30
      const ageGroup = ageNum < 18 ? '0-17' : ageNum < 40 ? '18-39' : ageNum < 60 ? '40-59' : '60+'
      const patientRes = await apiFetch('/api/v1/community/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: draft.patient_name,
          age_group: ageGroup,
          village_or_ward: draft.village_or_ward ?? '',
          consent_granted: draft.consent_given,
        }),
      })

      if (!patientRes.ok) {
        const err = await patientRes.json().catch(() => ({}))
        throw new Error(err.detail || `Patient registration failed (${patientRes.status})`)
      }
      const patientData = await patientRes.json()

      // 2. Submit idempotent assessment (safe to retry with client_local_id; creates referral when requested)
      const assessRes = await apiFetch('/api/v1/community/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_local_id: draft.client_local_id,
          community_patient_id: patientData.id,
          patient_name: draft.patient_name,
          condition: draft.condition,
          protocol_version: draft.protocol_version || 'v1.0-demo',
          answers: draft.answers,
          create_referral: draft.urgency_tier !== 'ROUTINE' || Boolean(draft.facility_note),
          recommended_facility: draft.facility_note || undefined,
          created_at_client: draft.created_at,
        }),
      })
      if (!assessRes.ok) {
        const err = await assessRes.json().catch(() => ({}))
        throw new Error(err.detail || `Assessment sync failed (${assessRes.status})`)
      }
      const assessData = await assessRes.json()

      // 3. Upload compressed offline photo if present and consented
      if (draft.photo_id && draft.photo_consent) {
        const photoRec = await getOfflinePhoto(draft.photo_id)
        if (photoRec) {
          const form = new FormData()
          form.append('file', photoRec.blob, `${draft.client_local_id}.jpg`)
          form.append('consent_given', 'true')
          const photoRes = await apiFetch(`/api/v1/community/assessments/${assessData.id}/photo`, {
            method: 'POST',
            body: form,
          })
          if (!photoRes.ok) {
            const err = await photoRes.json().catch(() => ({}))
            throw new Error(err.detail || `Photo upload failed (${photoRes.status})`)
          }
          await deleteOfflinePhoto(draft.photo_id)
        }
      }

      await saveOfflineAssessment({
        ...draft,
        sync_status: 'synced',
        server_assessment_id: assessData.id,
        sync_error: undefined,
        updated_at: new Date().toISOString(),
      })

      await addSyncHistory({
        id: `${draft.client_local_id}-${Date.now()}`,
        client_local_id: draft.client_local_id,
        patient_name: draft.patient_name,
        condition: draft.condition,
        status: 'synced',
        message: 'Synced to RESPONDA server',
        timestamp: new Date().toISOString(),
      })
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sync failed'
      await saveOfflineAssessment({
        ...draft,
        sync_status: 'failed',
        sync_error: message,
        updated_at: new Date().toISOString(),
      })
      await addSyncHistory({
        id: `${draft.client_local_id}-${Date.now()}`,
        client_local_id: draft.client_local_id,
        patient_name: draft.patient_name,
        condition: draft.condition,
        status: 'failed',
        message,
        timestamp: new Date().toISOString(),
      })
      return false
    }
  }

  const syncPendingNow = useCallback(async (): Promise<{ synced: number; failed: number }> => {
    if (isSyncing || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return { synced: 0, failed: 0 }
    }
    setIsSyncing(true)
    let synced = 0
    let failed = 0
    try {
      const all = await getOfflineAssessments()
      const queue = all.filter((d) => d.sync_status === 'pending' || d.sync_status === 'failed')
      for (const item of queue) {
        const ok = await syncOneDraft(item)
        if (ok) synced += 1
        else failed += 1
      }
      if (synced > 0) {
        setLastSyncedAt(new Date().toISOString())
      }
    } finally {
      setIsSyncing(false)
      await refreshQueueCount()
    }
    return { synced, failed }
  }, [isSyncing, refreshQueueCount])

  useEffect(() => {
    refreshQueueCount()
    loadProtocols()
    const handleOnline = () => {
      setIsOnline(true)
      loadProtocols()
      syncPendingNow()
    }
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [loadProtocols, refreshQueueCount, syncPendingNow])

  return React.createElement(
    OfflineContext.Provider,
    {
      value: {
        isOnline,
        pendingCount,
        isSyncing,
        lastSyncedAt,
        protocols,
        refreshQueueCount,
        syncPendingNow,
      },
    },
    children,
  )
}

export function useOffline(): OfflineContextValue {
  const ctx = useContext(OfflineContext)
  if (!ctx) {
    return {
      isOnline: true,
      pendingCount: 0,
      isSyncing: false,
      lastSyncedAt: null,
      protocols: FALLBACK_PROTOCOLS,
      refreshQueueCount: async () => {},
      syncPendingNow: async () => ({ synced: 0, failed: 0 }),
    }
  }
  return ctx
}
