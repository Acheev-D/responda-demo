import { useEffect, useState } from 'react'
import { RefreshCw, CheckCircle2, AlertCircle, Clock, WifiOff, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOffline } from '@/lib/communitySync'
import { useLanguage } from '@/lib/i18n'
import {
  deleteOfflineAssessment,
  getOfflineAssessments,
  getSyncHistory,
  OfflineAssessmentDraft,
  SyncHistoryItem,
} from '@/lib/offlineDb'

export default function AshaSyncPage() {
  const { isOnline, isSyncing, syncPendingNow, refreshQueueCount } = useOffline()
  const { t } = useLanguage()
  const [drafts, setDrafts] = useState<OfflineAssessmentDraft[]>([])
  const [history, setHistory] = useState<SyncHistoryItem[]>([])

  const loadAll = async () => {
    const [d, h] = await Promise.all([getOfflineAssessments(), getSyncHistory()])
    setDrafts(d)
    setHistory(h)
  }

  useEffect(() => {
    loadAll()
  }, [isSyncing])

  const handleSync = async () => {
    await syncPendingNow()
    await loadAll()
  }

  const handleRemoveSynced = async (id: string) => {
    await deleteOfflineAssessment(id)
    await refreshQueueCount()
    await loadAll()
  }

  const pending = drafts.filter((d) => d.sync_status !== 'synced')
  const synced = drafts.filter((d) => d.sync_status === 'synced')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#25213F]">
            {t('Offline Sync Queue', 'ऑफ़लाइन सिंक कतार')}
          </h1>
          <p className="text-xs text-[#524D6E]">
            {t(
              'Pending records are stored securely in IndexedDB and synced idempotently using client_local_id.',
              'बाकी रिकॉर्ड डिवाइस के IndexedDB में सुरक्षित हैं और नेटवर्क आने पर बिना दोहराव के सिंक होते हैं।',
            )}
          </p>
        </div>

        <Button variant="violet" onClick={handleSync} disabled={!isOnline || isSyncing || pending.length === 0}>
          <RefreshCw className={`w-4 h-4 mr-1.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? t('Syncing...', 'सिंक हो रहा है...') : t('Sync All Now', 'सभी सिंक करें')}</span>
        </Button>
      </div>

      {!isOnline && (
        <div className="p-4 rounded-[16px] bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-3 text-xs font-medium">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>
            {t(
              'You are currently offline. Assessments remain safely queued and will upload automatically once connectivity returns.',
              'आप अभी ऑफ़लाइन हैं। सभी जांच सुरक्षित हैं और इंटरनेट आने पर अपने-आप अपलोड हो जाएंगी।',
            )}
          </span>
        </div>
      )}

      {/* Pending / Failed Queue */}
      <section className="bg-surface border border-[#E6DFEE] rounded-[20px] p-5 space-y-3">
        <h2 className="font-heading text-base font-bold text-[#25213F]">
          {t('Pending & Retry Queue', 'बाकी और पुनः प्रयास कतार')} ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <p className="text-xs text-[#524D6E] py-3">
            {t('All assessments on this device are synced.', 'इस डिवाइस की सभी जांच सिंक हो चुकी हैं।')}
          </p>
        ) : (
          <div className="divide-y divide-[#E6DFEE]">
            {pending.map((item) => (
              <div key={item.client_local_id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#25213F]">
                    {item.patient_name}{' '}
                    <span className="text-xs font-normal text-[#524D6E] capitalize">• {item.condition}</span>
                  </p>
                  <p className="text-xs text-[#7E7899]">
                    {item.urgency_tier} • {new Date(item.created_at).toLocaleString()}
                  </p>
                  {item.sync_error && (
                    <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{item.sync_error}</span>
                    </p>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFF4E9] text-[#FF796D] border border-[#FF796D]/30">
                  <Clock className="w-3.5 h-3.5" />
                  <span className="capitalize">{item.sync_status}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Synced Records */}
      <section className="bg-surface border border-[#E6DFEE] rounded-[20px] p-5 space-y-3">
        <h2 className="font-heading text-base font-bold text-[#25213F]">
          {t('Synced on This Device', 'सिंक किए गए रिकॉर्ड')} ({synced.length})
        </h2>
        {synced.length === 0 ? (
          <p className="text-xs text-[#524D6E]">{t('No synced records cached yet.', 'अभी कोई सिंक रिकॉर्ड नहीं है।')}</p>
        ) : (
          <div className="divide-y divide-[#E6DFEE]">
            {synced.map((item) => (
              <div key={item.client_local_id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#25213F]">
                    {item.patient_name} • <span className="capitalize">{item.condition}</span>
                  </p>
                  <p className="text-xs text-[#7E7899]">
                    Server ID: {item.server_assessment_id || 'Linked'} • {new Date(item.updated_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('Synced', 'सिंक')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSynced(item.client_local_id)}
                    className="p-1.5 text-[#7E7899] hover:text-red-600"
                    aria-label="Clear local copy"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sync History */}
      {history.length > 0 && (
        <section className="bg-surface border border-[#E6DFEE] rounded-[20px] p-5 space-y-2">
          <h2 className="font-heading text-sm font-bold text-[#25213F]">{t('Sync Activity Log', 'सिंक लॉग')}</h2>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {history.map((h) => (
              <div key={h.id} className="text-xs flex items-center justify-between text-[#524D6E]">
                <span>
                  <strong className="text-[#25213F]">{h.patient_name}</strong> ({h.condition}) — {h.message}
                </span>
                <span className="text-[11px] text-[#7E7899]">{new Date(h.timestamp).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
