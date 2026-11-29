import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Stethoscope,
  Eye,
  HeartPulse,
  Volume2,
  Camera,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  PhoneCall,
  MapPin,
  ArrowLeft,
  ArrowRight,
  WifiOff,
  Save,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOffline } from '@/lib/communitySync'
import { speakText, stopSpeaking, useLanguage } from '@/lib/i18n'
import {
  CommunityCondition,
  compressAndStripExif,
  evaluateProtocolLocally,
  OfflineAssessmentDraft,
  saveOfflineAssessment,
  saveOfflinePhoto,
} from '@/lib/offlineDb'

type Step = 'patient' | 'condition' | 'questions' | 'photo' | 'outcome'

export default function AshaAssessmentPage() {
  const { isOnline, protocols, refreshQueueCount, syncPendingNow } = useOffline()
  const { lang, t } = useLanguage()

  const [step, setStep] = useState<Step>('patient')
  const [patientName, setPatientName] = useState('')
  const [age, setAge] = useState('')
  const [sex, setSex] = useState('female')
  const [village, setVillage] = useState('')
  const [phone, setPhone] = useState('')
  const [consentGiven, setConsentGiven] = useState(true)

  const [condition, setCondition] = useState<CommunityCondition>('respiratory')
  const [answers, setAnswers] = useState<Record<string, unknown>>({})
  const [notes, setNotes] = useState('')

  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [photoSizeKb, setPhotoSizeKb] = useState<number>(0)
  const [photoConsent, setPhotoConsent] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)

  const [facilityNote, setFacilityNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [savedDraft, setSavedDraft] = useState<OfflineAssessmentDraft | null>(null)

  const activeProtocol = protocols.find((p) => p.condition === condition) || protocols[0]

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null)
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { blob, previewDataUrl, sizeBytes } = await compressAndStripExif(file)
      setPhotoBlob(blob)
      setPhotoPreview(previewDataUrl)
      setPhotoSizeKb(Math.round(sizeBytes / 1024))
    } catch {
      setPhotoError(t('Could not process image. Please try another photo.', 'फोटो प्रोसेस नहीं हो सका। कृपया दूसरी फोटो चुनें।'))
    }
  }

  const evaluation = evaluateProtocolLocally(condition, answers)

  const handleSaveAssessment = async () => {
    setSaving(true)
    try {
      const clientLocalId =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `local-${Date.now()}-${Math.random().toString(16).slice(2)}`
      const now = new Date().toISOString()

      let photoId: string | undefined
      if (photoBlob && photoPreview && photoConsent) {
        photoId = `photo-${clientLocalId}`
        await saveOfflinePhoto({
          id: photoId,
          client_local_id: clientLocalId,
          mime_type: 'image/jpeg',
          size_bytes: photoBlob.size,
          blob: photoBlob,
          preview_data_url: photoPreview,
          created_at: now,
        })
      }

      const draft: OfflineAssessmentDraft = {
        client_local_id: clientLocalId,
        patient_name: patientName.trim(),
        age: age ? Number(age) : null,
        sex,
        village_or_ward: village.trim() || null,
        phone_optional: phone.trim() || null,
        consent_given: consentGiven,
        condition,
        protocol_version: activeProtocol.version,
        answers,
        notes: notes.trim() || undefined,
        urgency_tier: evaluation.urgency_tier,
        reason_codes: evaluation.reason_codes,
        recommended_next_step: evaluation.recommended_next_step,
        photo_id: photoId,
        photo_consent: photoConsent,
        facility_note: facilityNote.trim() || undefined,
        sync_status: 'pending',
        created_at: now,
        updated_at: now,
      }

      await saveOfflineAssessment(draft)
      await refreshQueueCount()

      if (isOnline) {
        await syncPendingNow()
      }
      setSavedDraft(draft)
    } finally {
      setSaving(false)
    }
  }

  const resetForm = () => {
    stopSpeaking()
    setStep('patient')
    setPatientName('')
    setAge('')
    setVillage('')
    setPhone('')
    setAnswers({})
    setNotes('')
    setPhotoPreview(null)
    setPhotoBlob(null)
    setPhotoConsent(false)
    setFacilityNote('')
    setSavedDraft(null)
  }

  if (savedDraft) {
    return (
      <div className="max-w-2xl mx-auto bg-surface border border-[#E6DFEE] rounded-[24px] p-6 sm:p-8 shadow-card space-y-5 text-center">
        <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-[#25213F]">
          {isOnline
            ? t('Assessment Saved & Synced', 'जांच सेव और सिंक हो गई')
            : t('Saved Safely Offline', 'ऑफ़लाइन सुरक्षित रूप से सेव हो गया')}
        </h1>
        <p className="text-sm text-[#524D6E]">
          {t(
            `Recorded ${savedDraft.condition} triage for ${savedDraft.patient_name} (${savedDraft.urgency_tier}).`,
            `${savedDraft.patient_name} के लिए ${savedDraft.condition} जांच (${savedDraft.urgency_tier}) दर्ज की गई।`,
          )}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Button variant="violet" onClick={resetForm}>
            {t('Start Another Assessment', 'एक और जांच करें')}
          </Button>
          <Link to="/asha/sync">
            <Button variant="outline">{t('View Sync Queue', 'सिंक कतार देखें')}</Button>
          </Link>
          <Link to="/asha/facilities">
            <Button variant="secondary">{t('Open Facility Navigator', 'स्वास्थ्य केंद्र देखें')}</Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header + Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#25213F]">
            {t('Community Triage Assessment', 'सामुदायिक स्वास्थ्य जांच')}
          </h1>
          <p className="text-xs text-[#524D6E]">
            {t('Protocol', 'प्रोटोकॉल')}: {activeProtocol.version} •{' '}
            {t('Demonstration triage support (not a clinical diagnosis)', 'केवल डेमो मार्गदर्शन (निदान नहीं)')}
          </p>
        </div>
        {!isOnline && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold">
            <WifiOff className="w-3.5 h-3.5" />
            <span>{t('Offline Mode Active', 'ऑफ़लाइन मोड')}</span>
          </span>
        )}
      </div>

      {/* Step Pills */}
      <div className="grid grid-cols-5 gap-2">
        {(['patient', 'condition', 'questions', 'photo', 'outcome'] as Step[]).map((s, idx) => {
          const active = step === s
          return (
            <button
              key={s}
              type="button"
              onClick={() => {
                if (s !== 'patient' && !patientName.trim()) return
                setStep(s)
              }}
              className={`py-2 px-2 rounded-[10px] text-[11px] font-semibold border transition-colors ${
                active
                  ? 'bg-[#25213F] text-white border-[#25213F]'
                  : 'bg-surface text-[#524D6E] border-[#E6DFEE]'
              }`}
            >
              {idx + 1}. {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          )
        })}
      </div>

      {/* Step 1: Patient & Consent */}
      {step === 'patient' && (
        <div className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-4 shadow-card">
          <h2 className="font-heading text-lg font-bold text-[#25213F]">
            {t('Step 1: Patient Details & Consent', 'चरण 1: रोगी विवरण और सहमति')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#25213F] mb-1">
                {t('Patient Full Name *', 'रोगी का पूरा नाम *')}
              </label>
              <input
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder={t('e.g. Ramesh Kumar', 'उदा. रमेश कुमार')}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#25213F] mb-1">{t('Age (years)', 'उम्र (वर्ष)')}</label>
              <input
                type="number"
                min={0}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g. 42"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#25213F] mb-1">{t('Sex', 'लिंग')}</label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
              >
                <option value="female">{t('Female', 'महिला')}</option>
                <option value="male">{t('Male', 'पुरुष')}</option>
                <option value="other">{t('Other', 'अन्य')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#25213F] mb-1">
                {t('Village / Ward', 'गांव / वार्ड')}
              </label>
              <input
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder={t('e.g. Sehore Ward 4', 'उदा. सीहोर वार्ड 4')}
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#25213F] mb-1">
                {t('Phone (Optional)', 'फ़ोन नंबर (वैकल्पिक)')}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4] text-xs text-[#25213F] cursor-pointer">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-0.5 rounded text-[#7765E8]"
            />
            <span>
              {t(
                'Patient / guardian verbal consent obtained to record symptoms and coordinate care.',
                'लक्षण दर्ज करने और स्वास्थ्य समन्वय के लिए रोगी / अभिभावक की सहमति प्राप्त हुई है।',
              )}
            </span>
          </label>

          <div className="flex justify-end">
            <Button
              variant="violet"
              disabled={!patientName.trim() || !consentGiven}
              onClick={() => setStep('condition')}
            >
              <span>{t('Continue', 'आगे बढ़ें')}</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Condition Selection */}
      {step === 'condition' && (
        <div className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-5 shadow-card">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-7 space-y-1">
              <h2 className="font-heading text-lg font-bold text-[#25213F]">
                {t('Step 2: Select Care Pathway', 'चरण 2: स्वास्थ्य समस्या चुनें')}
              </h2>
              <p className="text-xs text-[#524D6E]">
                {t(
                  'Choose the primary symptom category. Chest X-ray AI is strictly limited to clinical respiratory X-rays and is never applied to skin or eye concerns.',
                  'मुख्य लक्षण श्रेणी चुनें। चेस्ट एक्स-रे AI का उपयोग कभी भी त्वचा या आंख की जांच में नहीं किया जाता।',
                )}
              </p>
            </div>
            <div className="md:col-span-5">
              <img
                src="/images/community-conditions.jpg"
                alt="Respiratory, skin, and eye care motifs"
                className="w-full h-28 object-cover rounded-[14px] border border-[#E6DFEE]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { id: 'respiratory' as CommunityCondition, icon: HeartPulse, en: 'Respiratory', hi: 'श्वसन / सांस' },
              { id: 'skin' as CommunityCondition, icon: Stethoscope, en: 'Skin & Wound', hi: 'त्वचा और घाव' },
              { id: 'eye' as CommunityCondition, icon: Eye, en: 'Eye & Vision', hi: 'आंख और दृष्टि' },
            ].map((item) => {
              const Icon = item.icon
              const selected = condition === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCondition(item.id)
                    setAnswers({})
                  }}
                  className={`p-4 rounded-[16px] border text-left transition-all ${
                    selected
                      ? 'bg-[#25213F] text-white border-[#25213F] shadow-sm'
                      : 'bg-[#FFF4E9] text-[#25213F] border-[#E8DDD4] hover:border-[#7765E8]'
                  }`}
                >
                  <Icon className={`w-6 h-6 mb-2 ${selected ? 'text-[#FF796D]' : 'text-[#7765E8]'}`} />
                  <p className="font-heading text-sm font-bold">{t(item.en, item.hi)}</p>
                </button>
              )
            })}
          </div>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep('patient')}>
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              <span>{t('Back', 'पीछे')}</span>
            </Button>
            <Button variant="violet" onClick={() => setStep('questions')}>
              <span>{t('Start Questions', 'सवाल शुरू करें')}</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Structured Protocol Questions */}
      {step === 'questions' && (
        <div className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-5 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#25213F]">
                {activeProtocol.title[lang]}
              </h2>
              <p className="text-xs text-[#524D6E]">{activeProtocol.disclaimer[lang]}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                speakText(
                  activeProtocol.questions.map((q) => q.prompt[lang]).join('. '),
                  lang,
                )
              }
            >
              <Volume2 className="w-4 h-4 mr-1" />
              <span>{t('Voice Guide', 'आवाज़ सुनें')}</span>
            </Button>
          </div>

          <div className="space-y-4">
            {activeProtocol.questions.map((q) => (
              <div
                key={q.id}
                className={`p-4 rounded-[16px] border ${
                  q.red_flag ? 'bg-[#FFF4E9] border-[#FF796D]/40' : 'bg-[#FFF9F3] border-[#E6DFEE]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <p className="text-sm font-semibold text-[#25213F]">
                    {q.red_flag && (
                      <span className="inline-block mr-1.5 px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold uppercase">
                        {t('Red Flag', 'खतरे का संकेत')}
                      </span>
                    )}
                    {q.prompt[lang]}
                  </p>
                  <button
                    type="button"
                    onClick={() => speakText(q.prompt[lang], lang)}
                    className="text-[#7765E8] hover:text-[#25213F] p-1"
                    aria-label="Read question aloud"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                {q.type === 'boolean' && (
                  <div className="flex gap-2">
                    {[
                      { val: true, label: t('Yes', 'हाँ') },
                      { val: false, label: t('No', 'नहीं') },
                    ].map((opt) => (
                      <button
                        key={String(opt.val)}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.val }))}
                        className={`px-4 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                          answers[q.id] === opt.val
                            ? opt.val && q.red_flag
                              ? 'bg-[#FF796D] text-white border-[#FF796D]'
                              : 'bg-[#25213F] text-white border-[#25213F]'
                            : 'bg-white text-[#25213F] border-[#E6DFEE]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {q.type === 'choice' && q.options && (
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.value }))}
                        className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                          answers[q.id] === opt.value
                            ? 'bg-[#25213F] text-white border-[#25213F]'
                            : 'bg-white text-[#25213F] border-[#E6DFEE]'
                        }`}
                      >
                        {opt.label[lang]}
                      </button>
                    ))}
                  </div>
                )}

                {q.type === 'number' && (
                  <input
                    type="number"
                    min={q.min}
                    max={q.max}
                    value={(answers[q.id] as string | number | undefined) ?? ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [q.id]: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    placeholder={t('Optional number', 'वैकल्पिक संख्या')}
                    className="w-40 px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-white text-sm"
                  />
                )}
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#25213F] mb-1">
              {t('ASHA Observations / Notes (Optional)', 'आशा कार्यकर्ता के नोट्स (वैकल्पिक)')}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
            />
          </div>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep('condition')}>
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              <span>{t('Back', 'पीछे')}</span>
            </Button>
            <Button variant="violet" onClick={() => setStep('photo')}>
              <span>{t('Photo Documentation', 'फोटो दस्तावेज़')}</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 4: Optional Photo Capture (Compressed + EXIF Stripped) */}
      {step === 'photo' && (
        <div className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-4 shadow-card">
          <h2 className="font-heading text-lg font-bold text-[#25213F]">
            {t('Step 4: Optional Photo Documentation', 'चरण 4: वैकल्पिक फोटो दस्तावेज़')}
          </h2>
          <div className="p-3.5 rounded-[12px] bg-[#EAE4FF]/60 border border-[#7765E8]/25 text-xs text-[#25213F]">
            {t(
              'Your photograph is supporting information for healthcare review. It does not independently confirm a diagnosis. Photos are compressed on-device and GPS/EXIF metadata is removed.',
              'आपकी तस्वीर स्वास्थ्य समीक्षा के लिए सहायक जानकारी है। यह स्वतंत्र रूप से निदान की पुष्टि नहीं करती। डिवाइस पर ही फोटो संपीड़ित की जाती है और लोकेशन/EXIF डेटा हटा दिया जाता है।',
            )}
          </div>

          {!photoPreview ? (
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#7765E8]/40 rounded-[18px] p-8 bg-[#FFF4E9] cursor-pointer hover:bg-[#FFF0E0] transition-colors">
              <Camera className="w-8 h-8 text-[#7765E8] mb-2" />
              <span className="text-sm font-semibold text-[#25213F]">
                {t('Capture or Upload Photo (Optional)', 'फोटो लें या अपलोड करें (वैकल्पिक)')}
              </span>
              <span className="text-xs text-[#524D6E] mt-1">
                {t('JPEG/PNG/WebP — compressed automatically for rural networks', 'कम नेटवर्क के लिए अपने-आप संपीड़ित')}
              </span>
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoSelect} />
            </label>
          ) : (
            <div className="space-y-3">
              <div className="relative rounded-[16px] overflow-hidden border border-[#E6DFEE] bg-black/5">
                <img src={photoPreview} alt="Captured clinical reference" className="w-full max-h-64 object-contain" />
              </div>
              <div className="flex items-center justify-between text-xs text-[#524D6E]">
                <span>{t(`Compressed size: ${photoSizeKb} KB (EXIF stripped)`, `आकार: ${photoSizeKb} KB (EXIF हटाया गया)`)}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPhotoPreview(null)
                    setPhotoBlob(null)
                    setPhotoConsent(false)
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5 mr-1" />
                  <span>{t('Remove / Retake', 'हटाएं / दोबारा लें')}</span>
                </Button>
              </div>
              <label className="flex items-start gap-2.5 p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4] text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={photoConsent}
                  onChange={(e) => setPhotoConsent(e.target.checked)}
                  className="mt-0.5 rounded text-[#7765E8]"
                />
                <span>
                  {t(
                    'Patient consented to share this photograph with assigned RESPONDA clinicians.',
                    'रोगी ने यह फोटो नियुक्त डॉक्टर के साथ साझा करने की सहमति दी है।',
                  )}
                </span>
              </label>
            </div>
          )}

          {photoError && <p className="text-xs text-red-600 font-medium">{photoError}</p>}

          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setStep('questions')}>
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              <span>{t('Back', 'पीछे')}</span>
            </Button>
            <Button
              variant="violet"
              disabled={Boolean(photoPreview && !photoConsent)}
              onClick={() => setStep('outcome')}
            >
              <span>{t('Review Urgency Outcome', 'परिणाम देखें')}</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 5: Outcome & Save/Sync */}
      {step === 'outcome' && (
        <div className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-5 shadow-card">
          <div
            className={`p-5 rounded-[18px] border ${
              evaluation.urgency_tier === 'EMERGENCY'
                ? 'bg-red-50 border-red-200 text-red-900'
                : evaluation.urgency_tier === 'URGENT'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                <span className="font-heading text-lg font-bold">
                  {t('Urgency Tier', 'प्राथमिकता स्तर')}: {evaluation.urgency_tier}
                </span>
              </div>
              <button
                type="button"
                onClick={() => speakText(evaluation.recommended_next_step[lang], lang)}
                className="p-1.5 rounded-full bg-white/70 hover:bg-white"
                aria-label="Read outcome aloud"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm mt-2 font-medium">{evaluation.recommended_next_step[lang]}</p>
            <p className="text-xs mt-2 opacity-80">
              {t('Reason codes', 'कारण कोड')}: {evaluation.reason_codes.join(', ')}
            </p>
          </div>

          {evaluation.urgency_tier === 'EMERGENCY' && (
            <div className="flex flex-wrap gap-3">
              <a
                href="tel:112"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#FF796D] text-white text-sm font-semibold"
              >
                <PhoneCall className="w-4 h-4" />
                <span>{t('Call Emergency Services — 112', 'आपातकालीन सेवा 112 पर कॉल करें')}</span>
              </a>
              <Link to="/asha/facilities">
                <Button variant="outline">
                  <MapPin className="w-4 h-4 mr-1.5" />
                  <span>{t('Find Nearest Hospital', 'नजदीकी अस्पताल देखें')}</span>
                </Button>
              </Link>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#25213F] mb-1">
              {t('Recommended Facility / Referral Note (Optional)', 'अनुशंसित स्वास्थ्य केंद्र (वैकल्पिक)')}
            </label>
            <input
              type="text"
              value={facilityNote}
              onChange={(e) => setFacilityNote(e.target.value)}
              placeholder={t('e.g. Sehore CHC or District Hospital', 'उदा. सीहोर CHC या जिला अस्पताल')}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
            />
          </div>

          <div className="flex justify-between pt-2">
            <Button variant="outline" onClick={() => setStep('photo')}>
              <ArrowLeft className="w-4 h-4 mr-1.5" />
              <span>{t('Back', 'पीछे')}</span>
            </Button>
            <Button variant="violet" onClick={handleSaveAssessment} disabled={saving}>
              <Save className="w-4 h-4 mr-1.5" />
              <span>
                {saving
                  ? t('Saving...', 'सेव हो रहा है...')
                  : isOnline
                    ? t('Save & Sync Assessment', 'सेव और सिंक करें')
                    : t('Save Offline to Queue', 'ऑफ़लाइन कतार में सेव करें')}
              </span>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
