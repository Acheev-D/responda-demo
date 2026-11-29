// Offline-first IndexedDB storage + client-side image compression (EXIF-stripped)
// + offline deterministic protocol evaluation for RESPONDA Community Care.

export type CommunityCondition = 'respiratory' | 'skin' | 'eye'
export type UrgencyTier = 'EMERGENCY' | 'URGENT' | 'ROUTINE' | 'MANUAL_REVIEW'

export interface BilingualText {
  en: string
  hi: string
}

export interface ProtocolQuestion {
  id: string
  type: 'boolean' | 'choice' | 'number'
  prompt: BilingualText
  red_flag?: boolean
  options?: Array<{ value: string; label: BilingualText }>
  min?: number
  max?: number
}

export interface CommunityProtocol {
  condition: CommunityCondition
  version: string
  validated: boolean
  title: BilingualText
  subtitle: BilingualText
  disclaimer: BilingualText
  questions: ProtocolQuestion[]
}

export interface OfflineAssessmentDraft {
  client_local_id: string
  patient_name: string
  age?: number | null
  sex?: string | null
  village_or_ward?: string | null
  phone_optional?: string | null
  consent_given: boolean
  condition: CommunityCondition
  protocol_version: string
  answers: Record<string, unknown>
  notes?: string
  urgency_tier: UrgencyTier
  reason_codes: string[]
  recommended_next_step: BilingualText
  photo_id?: string
  photo_consent?: boolean
  facility_note?: string
  sync_status: 'pending' | 'syncing' | 'synced' | 'failed'
  sync_error?: string
  server_assessment_id?: string
  created_at: string
  updated_at: string
}

export interface OfflinePhotoRecord {
  id: string
  client_local_id: string
  mime_type: string
  size_bytes: number
  blob: Blob
  preview_data_url: string
  created_at: string
}

export interface CachedFacility {
  id: string
  name: string
  type: 'PHC' | 'CHC' | 'District Hospital' | 'Hospital' | string
  lat: number
  lon: number
  distanceKm?: number
  address?: string
  cached_at: string
}

export interface SyncHistoryItem {
  id: string
  client_local_id: string
  patient_name: string
  condition: CommunityCondition
  status: 'synced' | 'failed'
  message: string
  timestamp: string
}

const DB_NAME = 'responda_community_care_v1'
const DB_VERSION = 1

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains('protocols')) {
        db.createObjectStore('protocols', { keyPath: 'condition' })
      }
      if (!db.objectStoreNames.contains('assessments')) {
        db.createObjectStore('assessments', { keyPath: 'client_local_id' })
      }
      if (!db.objectStoreNames.contains('photos')) {
        db.createObjectStore('photos', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('cached_facilities')) {
        db.createObjectStore('cached_facilities', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('sync_history')) {
        db.createObjectStore('sync_history', { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly')
    const store = tx.objectStore(storeName)
    const req = store.getAll()
    req.onsuccess = () => resolve((req.result as T[]) || [])
    req.onerror = () => reject(req.error)
  })
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    const req = store.put(value)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly')
    const store = tx.objectStore(storeName)
    const req = store.get(key)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error)
  })
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    const req = store.delete(key)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

export async function saveProtocolsToCache(protocols: CommunityProtocol[]): Promise<void> {
  for (const p of protocols) {
    await idbPut('protocols', p)
  }
}

export async function getCachedProtocols(): Promise<CommunityProtocol[]> {
  return idbGetAll<CommunityProtocol>('protocols')
}

export async function saveOfflineAssessment(draft: OfflineAssessmentDraft): Promise<void> {
  await idbPut('assessments', draft)
}

export async function getOfflineAssessments(): Promise<OfflineAssessmentDraft[]> {
  const rows = await idbGetAll<OfflineAssessmentDraft>('assessments')
  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export async function deleteOfflineAssessment(clientLocalId: string): Promise<void> {
  await idbDelete('assessments', clientLocalId)
}

export async function saveOfflinePhoto(photo: OfflinePhotoRecord): Promise<void> {
  await idbPut('photos', photo)
}

export async function getOfflinePhoto(id: string): Promise<OfflinePhotoRecord | undefined> {
  return idbGet<OfflinePhotoRecord>('photos', id)
}

export async function deleteOfflinePhoto(id: string): Promise<void> {
  await idbDelete('photos', id)
}

export async function saveCachedFacilities(facilities: CachedFacility[]): Promise<void> {
  for (const f of facilities) {
    await idbPut('cached_facilities', f)
  }
}

export async function getCachedFacilities(): Promise<CachedFacility[]> {
  return idbGetAll<CachedFacility>('cached_facilities')
}

export async function addSyncHistory(item: SyncHistoryItem): Promise<void> {
  await idbPut('sync_history', item)
}

export async function getSyncHistory(): Promise<SyncHistoryItem[]> {
  const rows = await idbGetAll<SyncHistoryItem>('sync_history')
  return rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 30)
}

/**
 * Compresses an image file via offscreen <canvas>, which also strips all EXIF metadata
 * (including GPS coordinates and device tags) for patient privacy.
 */
export async function compressAndStripExif(
  file: File,
  maxDimension = 1280,
  quality = 0.78,
): Promise<{ blob: Blob; previewDataUrl: string; sizeBytes: number }> {
  const imageBitmap = await createImageBitmap(file)
  let { width, height } = imageBitmap
  if (width > maxDimension || height > maxDimension) {
    const scale = maxDimension / Math.max(width, height)
    width = Math.round(width * scale)
    height = Math.round(height * scale)
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }
  ctx.drawImage(imageBitmap, 0, 0, width, height)
  imageBitmap.close()

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to compress image'))),
      'image/jpeg',
      quality,
    )
  })
  const previewDataUrl = canvas.toDataURL('image/jpeg', quality)
  return { blob, previewDataUrl, sizeBytes: blob.size }
}

/**
 * Local deterministic evaluation matching backend `community_protocols.py` so ASHA workers
 * receive immediate urgency guidance even with zero network connectivity.
 */
export function evaluateProtocolLocally(
  condition: CommunityCondition,
  answers: Record<string, unknown>,
): { urgency_tier: UrgencyTier; reason_codes: string[]; recommended_next_step: BilingualText } {
  const reasonCodes: string[] = []
  let tier: UrgencyTier = 'ROUTINE'

  if (condition === 'respiratory') {
    if (answers.breathing_difficulty_rest) reasonCodes.push('RESP_BREATHLESS_AT_REST')
    if (answers.chest_pain_or_cyanosis) reasonCodes.push('RESP_CHEST_PAIN_OR_CYANOSIS')
    if (answers.cough_blood) reasonCodes.push('RESP_HEMOPTYSIS')
    const spo2 = Number(answers.spo2_percent)
    if (!Number.isNaN(spo2) && spo2 > 0 && spo2 < 92) reasonCodes.push('RESP_LOW_SPO2')

    if (reasonCodes.length > 0) {
      tier = 'EMERGENCY'
    } else if (
      answers.high_fever_days === '3_plus_days' ||
      answers.persistent_cough_2_weeks ||
      (!Number.isNaN(spo2) && spo2 >= 92 && spo2 <= 94)
    ) {
      tier = 'URGENT'
      if (answers.high_fever_days === '3_plus_days') reasonCodes.push('RESP_FEVER_3_PLUS_DAYS')
      if (answers.persistent_cough_2_weeks) reasonCodes.push('RESP_COUGH_2_WEEKS')
    }
  } else if (condition === 'skin') {
    if (answers.rapid_spreading_redness_or_pus) reasonCodes.push('SKIN_RAPID_SPREAD_OR_PUS')
    if (answers.high_fever_with_wound) reasonCodes.push('SKIN_SYSTEMIC_FEVER')
    if (answers.deep_bleeding_or_burn) reasonCodes.push('SKIN_DEEP_BLEED_OR_BURN')

    if (reasonCodes.length > 0) {
      tier = 'EMERGENCY'
    } else if (answers.duration_days === 'over_7_days' || answers.painful_swelling) {
      tier = 'URGENT'
      if (answers.duration_days === 'over_7_days') reasonCodes.push('SKIN_PERSISTENT_OVER_7_DAYS')
      if (answers.painful_swelling) reasonCodes.push('SKIN_PAINFUL_SWELLING')
    }
  } else if (condition === 'eye') {
    if (answers.sudden_vision_loss) reasonCodes.push('EYE_SUDDEN_VISION_LOSS')
    if (answers.severe_eye_pain_or_trauma) reasonCodes.push('EYE_SEVERE_PAIN_OR_TRAUMA')
    if (answers.chemical_or_foreign_body) reasonCodes.push('EYE_CHEMICAL_OR_FOREIGN_BODY')

    if (reasonCodes.length > 0) {
      tier = 'EMERGENCY'
    } else if (answers.pus_discharge_or_photophobia || answers.blurred_vision_gradual) {
      tier = 'URGENT'
      if (answers.pus_discharge_or_photophobia) reasonCodes.push('EYE_DISCHARGE_OR_PHOTOPHOBIA')
      if (answers.blurred_vision_gradual) reasonCodes.push('EYE_BLURRED_VISION')
    }
  }

  if (tier === 'EMERGENCY') {
    return {
      urgency_tier: 'EMERGENCY',
      reason_codes: reasonCodes,
      recommended_next_step: {
        en: 'Immediate emergency referral recommended. Call 112 or go to the nearest CHC / District Hospital emergency unit now.',
        hi: 'तत्काल आपातकालीन रेफरल की सलाह दी जाती है। अभी 112 पर कॉल करें या निकटतम CHC / जिला अस्पताल जाएं।',
      },
    }
  }
  if (tier === 'URGENT') {
    return {
      urgency_tier: 'URGENT',
      reason_codes: reasonCodes,
      recommended_next_step: {
        en: 'Same-day clinician review recommended at the nearest PHC or CHC.',
        hi: 'निकटतम PHC या CHC में आज ही डॉक्टर से जांच कराने की सलाह दी जाती है।',
      },
    }
  }
  return {
    urgency_tier: 'ROUTINE',
    reason_codes: ['NO_RED_FLAGS_REPORTED'],
    recommended_next_step: {
      en: 'No immediate red flags reported. Schedule routine PHC follow-up and monitor symptoms closely.',
      hi: 'कोई तत्काल गंभीर लक्षण नहीं मिला। नियमित PHC फॉलो-अप करें और लक्षणों पर नज़र रखें।',
    },
  }
}

export const FALLBACK_PROTOCOLS: CommunityProtocol[] = [
  {
    condition: 'respiratory',
    version: 'v1.0-demo',
    validated: false,
    title: { en: 'Respiratory & Breathing Screening', hi: 'श्वसन और सांस संबंधी जांच' },
    subtitle: {
      en: 'Structured red-flag check for cough, fever, breathlessness, or low oxygen.',
      hi: 'खांसी, बुखार, सांस फूलने या कम ऑक्सीजन के लिए संरचित जांच।',
    },
    disclaimer: {
      en: 'Demonstration protocol only — not a substitute for clinical diagnosis.',
      hi: 'केवल डेमो प्रोटोकॉल — यह डॉक्टर के निदान का विकल्प नहीं है।',
    },
    questions: [
      {
        id: 'breathing_difficulty_rest',
        type: 'boolean',
        red_flag: true,
        prompt: { en: 'Is the person breathless even while resting?', hi: 'क्या व्यक्ति को आराम करते समय भी सांस लेने में कठिनाई हो रही है?' },
      },
      {
        id: 'chest_pain_or_cyanosis',
        type: 'boolean',
        red_flag: true,
        prompt: { en: 'Any chest pain, bluish lips, or confusion?', hi: 'क्या सीने में दर्द, होंठ नीले पड़ना या भ्रम की स्थिति है?' },
      },
      {
        id: 'cough_blood',
        type: 'boolean',
        red_flag: true,
        prompt: { en: 'Is there blood in cough or sputum?', hi: 'क्या खांसी या बलगम में खून आ रहा है?' },
      },
      {
        id: 'spo2_percent',
        type: 'number',
        min: 50,
        max: 100,
        prompt: { en: 'Pulse oximeter SpO2 (%) if available (optional)', hi: 'यदि उपलब्ध हो तो पल्स ऑक्सीमीटर SpO2 (%) लिखें (वैकल्पिक)' },
      },
      {
        id: 'high_fever_days',
        type: 'choice',
        prompt: { en: 'How long has fever been present?', hi: 'बुखार कितने दिनों से है?' },
        options: [
          { value: 'none', label: { en: 'No fever', hi: 'बुखार नहीं है' } },
          { value: '1_2_days', label: { en: '1–2 days', hi: '1–2 दिन' } },
          { value: '3_plus_days', label: { en: '3 or more days', hi: '3 या अधिक दिन' } },
        ],
      },
      {
        id: 'persistent_cough_2_weeks',
        type: 'boolean',
        prompt: { en: 'Has cough lasted 2 weeks or more?', hi: 'क्या खांसी 2 सप्ताह या उससे अधिक समय से है?' },
      },
    ],
  },
  {
    condition: 'skin',
    version: 'v1.0-demo',
    validated: false,
    title: { en: 'Skin & Wound Care Screening', hi: 'त्वचा और घाव देखभाल जांच' },
    subtitle: {
      en: 'Structured triage for rashes, wounds, infections, or burns.',
      hi: 'चकत्ते, घाव, संक्रमण या जलने के लिए संरचित जांच।',
    },
    disclaimer: {
      en: 'Demonstration protocol only — Chest X-ray AI is never used on skin photographs.',
      hi: 'केवल डेमो प्रोटोकॉल — त्वचा की तस्वीरों पर चेस्ट एक्स-रे AI का उपयोग नहीं किया जाता।',
    },
    questions: [
      {
        id: 'rapid_spreading_redness_or_pus',
        type: 'boolean',
        red_flag: true,
        prompt: { en: 'Is redness/swelling spreading rapidly with pus or severe warmth?', hi: 'क्या लालिमा या सूजन तेजी से फैल रही है और मवाद या तेज गर्मी है?' },
      },
      {
        id: 'high_fever_with_wound',
        type: 'boolean',
        red_flag: true,
        prompt: { en: 'Does the person have high fever or chills with the wound/rash?', hi: 'क्या घाव या चकत्ते के साथ तेज बुखार या ठंड लग रही है?' },
      },
      {
        id: 'deep_bleeding_or_burn',
        type: 'boolean',
        red_flag: true,
        prompt: { en: 'Is there uncontrolled bleeding, deep wound, or large burn?', hi: 'क्या अनियंत्रित रक्तस्राव, गहरा घाव या बड़ा जलना है?' },
      },
      {
        id: 'painful_swelling',
        type: 'boolean',
        prompt: { en: 'Is the area noticeably painful or swollen?', hi: 'क्या उस हिस्से में दर्द या सूजन है?' },
      },
      {
        id: 'duration_days',
        type: 'choice',
        prompt: { en: 'How long has this skin concern been present?', hi: 'यह त्वचा समस्या कितने समय से है?' },
        options: [
          { value: 'under_3_days', label: { en: 'Less than 3 days', hi: '3 दिन से कम' } },
          { value: '3_7_days', label: { en: '3–7 days', hi: '3–7 दिन' } },
          { value: 'over_7_days', label: { en: 'More than 7 days', hi: '7 दिन से अधिक' } },
        ],
      },
    ],
  },
  {
    condition: 'eye',
    version: 'v1.0-demo',
    validated: false,
    title: { en: 'Eye & Vision Care Screening', hi: 'आंख और दृष्टि देखभाल जांच' },
    subtitle: {
      en: 'Early triage for redness, discharge, eye injury, or vision changes.',
      hi: 'आंखों में लालिमा, स्राव, चोट या दृष्टि बदलाव के लिए प्रारंभिक जांच।',
    },
    disclaimer: {
      en: 'Demonstration protocol only — Chest X-ray AI is never used on eye photographs.',
      hi: 'केवल डेमो प्रोटोकॉल — आंखों की तस्वीरों पर चेस्ट एक्स-रे AI का उपयोग नहीं किया जाता।',
    },
    questions: [
      {
        id: 'sudden_vision_loss',
        type: 'boolean',
        red_flag: true,
        prompt: { en: 'Has there been sudden vision loss or dark curtain in vision?', hi: 'क्या अचानक दिखाई देना बंद हुआ है या दृष्टि में काला पर्दा दिख रहा है?' },
      },
      {
        id: 'severe_eye_pain_or_trauma',
        type: 'boolean',
        red_flag: true,
        prompt: { en: 'Is there severe eye pain or recent eye injury?', hi: 'क्या आंख में तेज दर्द है या हाल ही में आंख में चोट लगी है?' },
      },
      {
        id: 'chemical_or_foreign_body',
        type: 'boolean',
        red_flag: true,
        prompt: { en: 'Did any chemical, ash, or sharp object enter the eye?', hi: 'क्या आंख में कोई रसायन, राख या नुकीली चीज गई है?' },
      },
      {
        id: 'pus_discharge_or_photophobia',
        type: 'boolean',
        prompt: { en: 'Is there sticky yellow/green discharge or pain in bright light?', hi: 'क्या आंख से चिपचिपा पीला/हरा स्राव आ रहा है या रोशनी में दर्द होता है?' },
      },
      {
        id: 'blurred_vision_gradual',
        type: 'boolean',
        prompt: { en: 'Has vision become blurry or hazy over recent weeks?', hi: 'क्या पिछले कुछ हफ्तों में नजर धुंधली हुई है?' },
      },
    ],
  },
]
