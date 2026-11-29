import { useEffect, useState } from 'react'
import { Search, FileText, Image as ImageIcon, ShieldCheck } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { useLanguage } from '@/lib/i18n'

interface HealthRecordItem {
  id: string
  type: 'xray_case' | 'symptom_assessment' | 'referral'
  title: string
  status: string
  risk_or_priority: string
  summary: string
  clinician_notes: string | null
  has_image: boolean
  created_at: string
}

export default function HealthRecordsPage() {
  const { t } = useLanguage()
  const [records, setRecords] = useState<HealthRecordItem[]>([])
  const [query, setQuery] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [loading, setLoading] = useState(true)

  const loadRecords = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      if (filterType !== 'all') params.set('record_type', filterType)
      const res = await apiFetch(`/api/v1/patient/records?${params.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setRecords(data.records || [])
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRecords()
  }, [filterType])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#25213F]">
            {t('Personal Health Records', 'व्यक्तिगत स्वास्थ्य रिकॉर्ड')}
          </h1>
          <p className="text-xs text-[#524D6E]">
            {t(
              'Chronological history of your assessments, chest X-ray reports, clinician notes, and referrals.',
              'आपकी जांच, एक्स-रे रिपोर्ट, डॉक्टर के नोट्स और रेफरल का क्रमबद्ध इतिहास।',
            )}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAE4FF] text-[#25213F] text-xs font-semibold">
          <ShieldCheck className="w-3.5 h-3.5 text-[#7765E8]" />
          <span>{t('Private Patient Access Only', 'केवल अधिकृत रोगी पहुंच')}</span>
        </span>
      </div>

      {/* Search & Filter */}
      <div className="bg-surface border border-[#E6DFEE] rounded-[18px] p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            loadRecords()
          }}
          className="relative flex-1"
        >
          <Search className="w-4 h-4 text-[#7E7899] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Search records, clinician notes, or symptoms...', 'रिकॉर्ड या डॉक्टर के नोट्स खोजें...')}
            className="w-full pl-9 pr-3 py-2 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
          />
        </form>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: t('All', 'सभी') },
            { id: 'symptom_assessment', label: t('Assessments', 'जांच') },
            { id: 'xray_case', label: t('X-Ray Reports', 'एक्स-रे रिपोर्ट') },
            { id: 'referral', label: t('Referrals', 'रेफरल') },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterType(f.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                filterType === f.id
                  ? 'bg-[#25213F] text-white border-[#25213F]'
                  : 'bg-[#FFF4E9] text-[#524D6E] border-[#E8DDD4]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Records List */}
      {loading ? (
        <div className="p-8 text-center text-sm text-[#524D6E]">{t('Loading records...', 'रिकॉर्ड लोड हो रहे हैं...')}</div>
      ) : records.length === 0 ? (
        <div className="bg-surface border border-[#E6DFEE] rounded-[20px] p-8 text-center text-sm text-[#524D6E]">
          {t('No matching health records found.', 'कोई स्वास्थ्य रिकॉर्ड नहीं मिला।')}
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((rec) => (
            <div key={`${rec.type}-${rec.id}`} className="bg-surface border border-[#E6DFEE] rounded-[18px] p-5 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#7765E8]" />
                  <h2 className="font-heading text-sm font-bold text-[#25213F]">{rec.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAE4FF] text-[#25213F]">
                    {rec.risk_or_priority.replace('_', ' ')}
                  </span>
                  <span className="text-xs text-[#7E7899]">{new Date(rec.created_at).toLocaleDateString()}</span>
                </div>
              </div>
              <p className="text-xs text-[#524D6E]">{rec.summary}</p>
              {rec.clinician_notes && (
                <div className="p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4] text-xs text-[#25213F]">
                  <strong>{t('Clinician Notes', 'डॉक्टर की टिप्पणी')}:</strong> {rec.clinician_notes}
                </div>
              )}
              {rec.has_image && (
                <p className="text-[11px] text-[#7765E8] font-medium flex items-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{t('Supporting image attached in private clinical storage', 'सहायक छवि सुरक्षित रूप से संलग्न है')}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
