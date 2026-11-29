import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Stethoscope,
  Eye,
  HeartPulse,
  Bandage,
  Sparkles,
  Camera,
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Upload,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api'
import { useLanguage } from '@/lib/i18n'
import { compressAndStripExif } from '@/lib/offlineDb'

type Category = 'skin' | 'eye' | 'wound' | 'respiratory' | 'general'

interface AssessmentResult {
  id: string
  category: Category
  risk_level: 'LOW_RISK' | 'MODERATE_RISK' | 'HIGH_RISK'
  clinician_review_required: boolean
  emergency_override: boolean
  explanation: string
  recommended_next_step: string
  has_photo: boolean
}

const CATEGORIES: Array<{
  id: Category
  icon: typeof HeartPulse
  en: string
  hi: string
  descEn: string
  descHi: string
  symptoms: string[]
  warnings: string[]
}> = [
  {
    id: 'respiratory',
    icon: HeartPulse,
    en: 'Respiratory Problems',
    hi: 'श्वसन समस्याएं',
    descEn: 'Cough, wheezing, fever, or shortness of breath',
    descHi: 'खांसी, घरघराहट, बुखार या सांस फूलना',
    symptoms: ['Dry cough', 'Productive cough', 'Fever', 'Shortness of breath', 'Sore throat'],
    warnings: ['Severe difficulty breathing at rest', 'Chest pain or pressure', 'Bluish lips or face', 'Coughing up blood'],
  },
  {
    id: 'skin',
    icon: Sparkles,
    en: 'Skin Problems',
    hi: 'त्वचा समस्याएं',
    descEn: 'Rashes, itching, swelling, or persistent skin changes',
    descHi: 'चकत्ते, खुजली, सूजन या त्वचा में बदलाव',
    symptoms: ['Red rash', 'Itching', 'Swelling', 'Dry/scaly patch', 'Blisters'],
    warnings: ['Rapidly spreading redness', 'Difficulty breathing with rash', 'High fever with rash'],
  },
  {
    id: 'eye',
    icon: Eye,
    en: 'Eye Problems',
    hi: 'आंखों की समस्याएं',
    descEn: 'Redness, sticky discharge, blurred vision, or eye pain',
    descHi: 'लालिमा, स्राव, धुंधली दृष्टि या दर्द',
    symptoms: ['Eye redness', 'Watery or sticky discharge', 'Itching', 'Mild blurred vision'],
    warnings: ['Sudden vision loss', 'Severe eye pain or trauma', 'Chemical splash in eye'],
  },
  {
    id: 'wound',
    icon: Bandage,
    en: 'Wounds & Infections',
    hi: 'घाव और संक्रमण',
    descEn: 'Cuts, burns, pus, or slow-healing wounds',
    descHi: 'कट, जलन, मवाद या देर से भरने वाले घाव',
    symptoms: ['Fresh cut or scrape', 'Minor burn', 'Localized warmth', 'Pus or fluid'],
    warnings: ['Uncontrolled bleeding', 'Deep wound or large burn', 'High fever or chills'],
  },
  {
    id: 'general',
    icon: Stethoscope,
    en: 'General Health Concerns',
    hi: 'सामान्य स्वास्थ्य चिंताएं',
    descEn: 'Fatigue, headache, body ache, or general fever',
    descHi: 'थकान, सिरदर्द, शरीर दर्द या सामान्य बुखार',
    symptoms: ['Fever', 'Fatigue', 'Headache', 'Body ache', 'Nausea'],
    warnings: ['Confusion or fainting', 'Persistent high fever (>3 days)', 'Severe dehydration'],
  },
]

export default function SmartSymptomAssistant() {
  const { lang, t } = useLanguage()
  const [screen, setScreen] = useState<'category' | 'questions' | 'result'>('category')
  const [category, setCategory] = useState<Category>('respiratory')
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([])
  const [duration, setDuration] = useState('1-2 days')
  const [severity, setSeverity] = useState<'mild' | 'moderate' | 'severe'>('mild')
  const [medicalHistory, setMedicalHistory] = useState('')
  const [warningSigns, setWarningSigns] = useState<string[]>([])
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<AssessmentResult | null>(null)

  const activeCat = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0]

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item])
  }

  const handleFileChange = async (file?: File) => {
    if (!file) return
    try {
      const { blob, previewDataUrl } = await compressAndStripExif(file)
      setPhotoBlob(blob)
      setPhotoPreview(previewDataUrl)
    } catch {
      setError(t('Could not process image file.', 'फोटो प्रोसेस नहीं हो सका।'))
    }
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    setError(null)
    try {
      const res = await apiFetch('/api/v1/patient/assessments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          language: lang,
          symptoms: selectedSymptoms,
          duration,
          severity,
          medical_history: medicalHistory,
          warning_signs: warningSigns,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || 'Unable to submit symptom assessment')
      }
      const data: AssessmentResult = await res.json()

      if (photoBlob) {
        const form = new FormData()
        form.append('file', photoBlob, 'patient-photo.jpg')
        const up = await apiFetch(`/api/v1/patient/assessments/${data.id}/photo`, {
          method: 'POST',
          body: form,
        })
        if (up.ok) {
          data.has_photo = true
        }
      }

      setResult(data)
      setScreen('result')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  const reset = () => {
    setScreen('category')
    setSelectedSymptoms([])
    setWarningSigns([])
    setMedicalHistory('')
    setPhotoBlob(null)
    setPhotoPreview(null)
    setResult(null)
    setError(null)
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#25213F]">
            {t('Smart AI Symptom Assistant', 'स्मार्ट AI लक्षण सहायक')}
          </h1>
          <p className="text-xs text-[#524D6E]">
            {t(
              'Guided preliminary risk triage with clinician oversight. Never a confirmed diagnosis or prescription.',
              'डॉक्टर की निगरानी के साथ प्रारंभिक जोखिम जांच। यह कोई अंतिम निदान या दवा पर्ची नहीं है।',
            )}
          </p>
        </div>
        <Link to="/patient/respiratory">
          <Button variant="outline" size="sm" className="gap-1.5">
            <Upload className="w-3.5 h-3.5 text-[#7765E8]" />
            <span>{t('Chest X-Ray AI Upload', 'चेस्ट एक्स-रे AI अपलोड')}</span>
          </Button>
        </Link>
      </div>

      {/* Screen 1: Category */}
      {screen === 'category' && (
        <div className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-5 shadow-card">
          <h2 className="font-heading text-lg font-bold text-[#25213F]">
            {t('1. Select your primary health concern', '1. अपनी मुख्य स्वास्थ्य समस्या चुनें')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon
              const selected = category === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategory(cat.id)
                    setSelectedSymptoms([])
                    setWarningSigns([])
                  }}
                  className={`p-4 rounded-[16px] border text-left transition-all flex items-start gap-3 ${
                    selected
                      ? 'bg-[#25213F] text-white border-[#25213F]'
                      : 'bg-[#FFF4E9] text-[#25213F] border-[#E8DDD4] hover:border-[#7765E8]'
                  }`}
                >
                  <Icon className={`w-6 h-6 shrink-0 mt-0.5 ${selected ? 'text-[#FF796D]' : 'text-[#7765E8]'}`} />
                  <div>
                    <p className="font-heading text-sm font-bold">{t(cat.en, cat.hi)}</p>
                    <p className={`text-xs mt-0.5 ${selected ? 'text-[#EAE6FD]/80' : 'text-[#524D6E]'}`}>
                      {t(cat.descEn, cat.descHi)}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="flex justify-end">
            <Button variant="violet" onClick={() => setScreen('questions')}>
              <span>{t('Continue to Questionnaire', 'प्रश्नावली पर जाएं')}</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Screen 2: Guided Questionnaire */}
      {screen === 'questions' && (
        <div className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-5 shadow-card">
          <h2 className="font-heading text-lg font-bold text-[#25213F]">
            {t(`2. ${activeCat.en} Questionnaire`, `2. ${activeCat.hi} प्रश्नावली`)}
          </h2>

          {/* Symptoms */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#25213F]">
              {t('Select symptoms you are experiencing', 'अपने लक्षण चुनें')}
            </p>
            <div className="flex flex-wrap gap-2">
              {activeCat.symptoms.map((sym) => {
                const active = selectedSymptoms.includes(sym)
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleItem(selectedSymptoms, setSelectedSymptoms, sym)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[#7765E8] text-white border-[#7765E8]'
                        : 'bg-[#FFF4E9] text-[#25213F] border-[#E8DDD4]'
                    }`}
                  >
                    {sym}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Duration & Severity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#25213F] mb-1">
                {t('Duration', 'अवधि')}
              </label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
              >
                <option value="Today / <24 hours">Today (&lt;24 hours)</option>
                <option value="1-2 days">1–2 days</option>
                <option value="3-6 days">3–6 days</option>
                <option value="1+ week">1 week or longer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#25213F] mb-1">
                {t('Severity', 'गंभीरता')}
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as 'mild' | 'moderate' | 'severe')}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
              >
                <option value="mild">{t('Mild', 'हल्का')}</option>
                <option value="moderate">{t('Moderate', 'मध्यम')}</option>
                <option value="severe">{t('Severe', 'गंभीर')}</option>
              </select>
            </div>
          </div>

          {/* Warning Signs */}
          <div className="p-4 rounded-[16px] bg-[#FFE5DA]/55 border border-[#FF796D]/40 space-y-2">
            <p className="text-xs font-bold text-[#25213F] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#FF796D]" />
              <span>{t('Warning Signs (Check any that apply)', 'चेतावनी के संकेत (यदि लागू हो तो चुनें)')}</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeCat.warnings.map((w) => (
                <label key={w} className="flex items-center gap-2 text-xs text-[#25213F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={warningSigns.includes(w)}
                    onChange={() => toggleItem(warningSigns, setWarningSigns, w)}
                    className="rounded text-[#FF796D]"
                  />
                  <span>{w}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Medical History */}
          <div>
            <label className="block text-xs font-semibold text-[#25213F] mb-1">
              {t('Relevant Medical History / Allergies (Optional)', 'पिछला चिकित्सीय इतिहास / एलर्जी (वैकल्पिक)')}
            </label>
            <input
              type="text"
              value={medicalHistory}
              onChange={(e) => setMedicalHistory(e.target.value)}
              placeholder={t('e.g. Asthma, diabetes, penicillin allergy', 'उदा. अस्थमा, मधुमेह, एलर्जी')}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
            />
          </div>

          {/* Optional Photo Upload (Compressed + EXIF stripped) */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#25213F]">
              {t('Optional Supporting Photograph (Compressed & EXIF-stripped)', 'वैकल्पिक फोटो (डिवाइस पर संपीड़ित)')}
            </p>
            {!photoPreview ? (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  handleFileChange(e.dataTransfer.files?.[0])
                }}
                className="flex flex-col items-center justify-center p-5 rounded-[16px] border-2 border-dashed border-[#7765E8]/35 bg-[#FFF4E9] cursor-pointer"
              >
                <Camera className="w-6 h-6 text-[#7765E8] mb-1.5" />
                <span className="text-xs font-semibold text-[#25213F]">
                  {t('Drag & drop, choose file, or capture photo', 'फोटो खींचें या अपलोड करें')}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                />
              </label>
            ) : (
              <div className="flex items-center gap-3 p-3 rounded-[14px] bg-[#FFF4E9] border border-[#E8DDD4]">
                <img src={photoPreview} alt="Upload preview" className="w-16 h-16 object-cover rounded-[10px]" />
                <div className="flex-1 text-xs text-[#524D6E]">
                  {t('Compressed & ready for clinician review.', 'समीक्षा के लिए तैयार।')}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPhotoBlob(null)
                    setPhotoPreview(null)
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}
          </div>

          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setScreen('category')}>
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              <span>{t('Back', 'पीछे')}</span>
            </Button>
            <Button variant="violet" onClick={handleSubmit} disabled={submitting}>
              <span>{submitting ? t('Evaluating...', 'जांच हो रही है...') : t('Get Preliminary Assessment', 'प्रारंभिक जांच देखें')}</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Screen 3: Assessment Result */}
      {screen === 'result' && result && (
        <div className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-5 shadow-card">
          <div
            className={`p-5 rounded-[18px] border ${
              result.risk_level === 'HIGH_RISK'
                ? 'bg-red-50 border-red-200 text-red-900'
                : result.risk_level === 'MODERATE_RISK'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {result.risk_level === 'LOW_RISK' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
              <h2 className="font-heading text-lg font-bold">
                {t('Preliminary Risk Category', 'प्रारंभिक जोखिम श्रेणी')}: {result.risk_level.replace('_', ' ')}
              </h2>
            </div>
            <p className="text-sm mt-2">{result.explanation}</p>
            <p className="text-xs mt-2 font-semibold">{result.recommended_next_step}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-[14px] bg-[#FFF4E9] border border-[#E8DDD4]">
              <p className="font-semibold text-[#25213F]">{t('Clinician Review Required', 'डॉक्टर समीक्षा आवश्यक')}</p>
              <p className="text-[#524D6E] mt-0.5">
                {result.clinician_review_required ? t('Yes — Recommended', 'हाँ — अनुशंसित') : t('Routine self-monitoring', 'नियमित निगरानी')}
              </p>
            </div>
            <div className="p-3.5 rounded-[14px] bg-[#FFF4E9] border border-[#E8DDD4]">
              <p className="font-semibold text-[#25213F]">{t('Safety Notice', 'सुरक्षा सूचना')}</p>
              <p className="text-[#524D6E] mt-0.5">
                {t('Not a confirmed medical diagnosis or prescription.', 'यह अंतिम चिकित्सा निदान या दवा पर्ची नहीं है।')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {result.emergency_override && (
              <a
                href="tel:112"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#FF796D] text-white text-sm font-semibold"
              >
                <PhoneCall className="w-4 h-4" />
                <span>{t('Call Emergency 112', 'आपातकालीन 112 कॉल करें')}</span>
              </a>
            )}
            <Link to="/patient/appointments">
              <Button variant="violet" className="gap-1.5">
                <Calendar className="w-4 h-4" />
                <span>{t('Book Clinician Appointment', 'डॉक्टर अपॉइंटमेंट बुक करें')}</span>
              </Button>
            </Link>
            <Link to="/patient/records">
              <Button variant="outline">{t('View in Health Records', 'स्वास्थ्य रिकॉर्ड देखें')}</Button>
            </Link>
            <Button variant="ghost" onClick={reset}>
              {t('Start New Assessment', 'नई जांच करें')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
