import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardPlus,
  RefreshCw,
  MapPin,
  PhoneCall,
  AlertTriangle,
  CheckCircle2,
  Clock,
  WifiOff,
  ArrowRight,
  Users,
} from 'lucide-react'
import { motion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api'
import { useOffline } from '@/lib/communitySync'
import { useLanguage } from '@/lib/i18n'
import { getOfflineAssessments, OfflineAssessmentDraft } from '@/lib/offlineDb'

interface AshaStats {
  saved_assessments: number
  referrals_created: number
  follow_ups_due: number
  registered_patients: number
}

export default function AshaDashboard() {
  const { isOnline, pendingCount, isSyncing, syncPendingNow } = useOffline()
  const { t } = useLanguage()
  const [stats, setStats] = useState<AshaStats>({
    saved_assessments: 0,
    referrals_created: 0,
    follow_ups_due: 0,
    registered_patients: 0,
  })
  const [localDrafts, setLocalDrafts] = useState<OfflineAssessmentDraft[]>([])

  useEffect(() => {
    getOfflineAssessments().then(setLocalDrafts).catch(() => {})
    if (isOnline) {
      apiFetch('/api/v1/community/asha/stats')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data) setStats(data)
        })
        .catch(() => {})
    }
  }, [isOnline, pendingCount])

  const todayPrefix = new Date().toISOString().slice(0, 10)
  const localToday = localDrafts.filter((d) => d.created_at.startsWith(todayPrefix) && d.sync_status !== 'synced').length

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-surface border border-[#E6DFEE] rounded-[24px] p-5 sm:p-7 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
      >
        <div className="lg:col-span-7 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAE4FF] text-[#25213F] text-xs font-semibold">
            <span>RESPONDA Community Care</span>
            <span className="text-[#7765E8]">•</span>
            <span>{t('ASHA / CHW Mode', 'आशा / सामुदायिक स्वास्थ्य कार्यकर्ता')}</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#25213F] leading-tight">
            {t('Your Community Care Workspace', 'आपका सामुदायिक स्वास्थ्य कार्यक्षेत्र')}
          </h1>
          <p className="text-sm text-[#524D6E] max-w-xl">
            {t(
              'Conduct structured respiratory, skin, and eye triage even without internet. Assessments save safely on your device and sync automatically when connected.',
              'बिना इंटरनेट के भी श्वसन, त्वचा और आंखों की जांच करें। सभी रिकॉर्ड सुरक्षित रूप से डिवाइस में सेव होते हैं और नेटवर्क आने पर अपने-आप सिंक हो जाते हैं।',
            )}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link to="/asha/assess">
              <Button variant="violet" size="lg" className="gap-2">
                <ClipboardPlus className="w-4 h-4" />
                <span>{t('New Assessment', 'नई जांच शुरू करें')}</span>
              </Button>
            </Link>
            <Link to="/asha/facilities">
              <Button variant="secondary" size="lg" className="gap-2">
                <MapPin className="w-4 h-4" />
                <span>{t('Find Facility', 'नजदीकी केंद्र खोजें')}</span>
              </Button>
            </Link>
            <a
              href="tel:112"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[14px] bg-[#FF796D] text-white text-sm font-semibold hover:bg-[#f0675b] transition-colors"
            >
              <PhoneCall className="w-4 h-4" />
              <span>{t('Emergency 112', 'आपातकालीन 112')}</span>
            </a>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-[20px] overflow-hidden border border-[#E6DFEE] bg-[#FFF4E9]">
            <img
              src="/images/asha-community-care.jpg"
              alt="ASHA worker guiding a community family"
              className="w-full h-52 sm:h-60 object-cover"
            />
          </div>
        </div>
      </motion.section>

      {/* Offline / Pending Sync Banner */}
      {(!isOnline || pendingCount > 0) && (
        <div
          className={`rounded-[18px] p-4 border flex flex-wrap items-center justify-between gap-3 ${
            !isOnline
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-[#EAE4FF]/60 border-[#7765E8]/30 text-[#25213F]'
          }`}
        >
          <div className="flex items-center gap-3">
            {!isOnline ? (
              <WifiOff className="w-5 h-5 text-amber-700 shrink-0" />
            ) : (
              <RefreshCw className={`w-5 h-5 text-[#7765E8] shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
            )}
            <div>
              <p className="text-sm font-semibold">
                {!isOnline
                  ? t('Working Offline — Local Storage Active', 'ऑफ़लाइन मोड सक्रिय — स्थानीय स्टोरेज चालू')
                  : t(`${pendingCount} assessment(s) waiting to sync`, `${pendingCount} जांच सिंक होने के लिए तैयार हैं`)}
              </p>
              <p className="text-xs opacity-80">
                {!isOnline
                  ? t(
                      'Protocols are cached on this device. New assessments will sync automatically once online.',
                      'प्रोटोकॉल इस डिवाइस पर सेव हैं। नेटवर्क आने पर नई जांच अपने-आप सिंक हो जाएंगी।',
                    )
                  : t('Click Sync Now to upload queued records to RESPONDA.', 'कतार में मौजूद रिकॉर्ड अपलोड करने के लिए अभी सिंक करें दबाएं।')}
              </p>
            </div>
          </div>
          {isOnline && pendingCount > 0 && (
            <Button variant="violet" size="sm" onClick={() => syncPendingNow()} disabled={isSyncing}>
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? t('Syncing...', 'सिंक हो रहा है...') : t('Sync Now', 'अभी सिंक करें')}</span>
            </Button>
          )}
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-[#E6DFEE] rounded-[18px] p-4">
          <div className="flex items-center justify-between text-xs text-[#524D6E] font-medium">
            <span>{t('Saved Assessments', 'कुल सुरक्षित जांच')}</span>
            <Clock className="w-4 h-4 text-[#7765E8]" />
          </div>
          <p className="font-heading text-2xl font-bold text-[#25213F] mt-2">
            {stats.saved_assessments + localToday}
          </p>
        </div>

        <div className="bg-surface border border-[#E6DFEE] rounded-[18px] p-4">
          <div className="flex items-center justify-between text-xs text-[#524D6E] font-medium">
            <span>{t('Pending Sync', 'सिंक बाकी')}</span>
            <RefreshCw className="w-4 h-4 text-[#FF796D]" />
          </div>
          <p className="font-heading text-2xl font-bold text-[#25213F] mt-2">{pendingCount}</p>
        </div>

        <div className="bg-surface border border-[#E6DFEE] rounded-[18px] p-4">
          <div className="flex items-center justify-between text-xs text-[#524D6E] font-medium">
            <span>{t('Follow-ups Due', 'फॉलो-अप बाकी')}</span>
            <AlertTriangle className="w-4 h-4 text-[#FF796D]" />
          </div>
          <p className="font-heading text-2xl font-bold text-[#25213F] mt-2">{stats.follow_ups_due}</p>
        </div>

        <div className="bg-surface border border-[#E6DFEE] rounded-[18px] p-4">
          <div className="flex items-center justify-between text-xs text-[#524D6E] font-medium">
            <span>{t('Referrals Created', 'बनाए गए रेफरल')}</span>
            <Users className="w-4 h-4 text-[#7765E8]" />
          </div>
          <p className="font-heading text-2xl font-bold text-[#25213F] mt-2">{stats.referrals_created}</p>
        </div>
      </section>

      {/* Recent Device Assessments */}
      <section className="bg-surface border border-[#E6DFEE] rounded-[20px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-base font-bold text-[#25213F]">
              {t('Recent Device Assessments', 'हाल की स्थानीय जांच')}
            </h2>
            <p className="text-xs text-[#524D6E]">
              {t('Saved on this device for offline resilience and auditability.', 'ऑफ़लाइन सुरक्षा के लिए इस डिवाइस पर सुरक्षित।')}
            </p>
          </div>
          <Link to="/asha/sync" className="text-xs font-semibold text-[#7765E8] hover:underline flex items-center gap-1">
            <span>{t('Open Sync Queue', 'सिंक कतार देखें')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {localDrafts.length === 0 ? (
          <div className="rounded-[14px] bg-[#FFF4E9] border border-[#E8DDD4] p-5 text-center space-y-2">
            <p className="text-sm font-medium text-[#25213F]">
              {t('No assessments recorded on this device yet.', 'इस डिवाइस पर अभी तक कोई जांच दर्ज नहीं की गई है।')}
            </p>
            <Link to="/asha/assess">
              <Button variant="violet" size="sm">
                {t('Start First Assessment', 'पहली जांच शुरू करें')}
              </Button>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#E6DFEE]">
            {localDrafts.slice(0, 5).map((item) => (
              <div key={item.client_local_id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#25213F]">
                    {item.patient_name}{' '}
                    <span className="text-xs font-normal text-[#524D6E] capitalize">• {item.condition}</span>
                  </p>
                  <p className="text-xs text-[#7E7899]">
                    {item.village_or_ward || t('Community visit', 'सामुदायिक भेंट')} •{' '}
                    {new Date(item.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      item.urgency_tier === 'EMERGENCY'
                        ? 'bg-red-100 text-red-700'
                        : item.urgency_tier === 'URGENT'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {item.urgency_tier}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      item.sync_status === 'synced'
                        ? 'bg-[#EAE4FF] text-[#25213F]'
                        : 'bg-[#FFF4E9] text-[#FF796D] border border-[#FF796D]/30'
                    }`}
                  >
                    {item.sync_status === 'synced' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    <span className="capitalize">{item.sync_status}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
