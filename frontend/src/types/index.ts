// RESPONDA — shared TypeScript types

export type UserRole = 'patient' | 'clinician' | 'asha' | 'admin'

export interface User {
  id: string
  display_name: string
  email: string
  role: UserRole
}

export type PriorityTier = 'EMERGENCY' | 'PRIORITY_REVIEW' | 'MANUAL_REVIEW' | 'ROUTINE'

export type QualityStatus = 'ACCEPTED' | 'REVIEW_REQUIRED' | 'REJECTED'

export type AnalysisState =
  | 'COMPLETED'
  | 'REQUIRES_PROFESSIONAL_REVIEW'
  | 'IMAGE_QUALITY_INSUFFICIENT'
  | 'MODEL_UNAVAILABLE'
  | 'FAILED'
  | 'NOT_APPLICABLE'

export type ReferralStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'REFERRED'
  | 'APPOINTMENT_SCHEDULED'
  | 'COMPLETED'
  | 'CLOSED'

export interface QualityCheckItem {
  name: string
  passed: boolean
  status: 'PASS' | 'WARN' | 'FAIL'
  detail: string
}

export interface PatientCaseResponse {
  id: string
  patient_id: string
  symptoms: Record<string, any>
  emergency_flags: string[]
  priority_tier: PriorityTier
  priority_reasons: string[]
  case_status: string
  created_at: string
  has_image: boolean
  image_id?: string | null
  image_quality_status?: QualityStatus | null
  quality_reasons?: string[]
  quality_checks?: QualityCheckItem[]
  analysis_status_display?: string | null
}

export interface ReviewResponse {
  id: string
  case_id: string
  clinician_id: string
  review_notes: string
  priority_override?: PriorityTier | null
  override_reason?: string | null
  reviewed_at: string
}

export interface AuditLogResponse {
  id: string
  actor_id: string
  action: string
  resource_type: string
  resource_id: string
  timestamp: string
  details: Record<string, any>
}

export interface ClinicianStatsResponse {
  total_assigned: number
  emergency: number
  priority_review: number
  manual_review: number
  routine: number
  pending_referrals: number
  reviewed_count: number
}

export interface ClinicianCaseResponse {
  id: string
  patient_id: string
  patient_display_name?: string | null
  assigned_clinician_id?: string | null
  symptoms: Record<string, any>
  emergency_flags: string[]
  priority_tier: PriorityTier
  priority_reasons: string[]
  case_status: string
  created_at: string
  image_id?: string | null
  quality_status?: QualityStatus | null
  quality_reasons: string[]
  model_name?: string | null
  model_version?: string | null
  preprocessing_version?: string | null
  analysis_state?: AnalysisState | null
  model_scores?: Record<string, number> | null
  model_limitations_notice?: string
  reviews?: ReviewResponse[]
  audit_history?: AuditLogResponse[]
}

export interface ReferralEventResponse {
  id: string
  referral_id: string
  status: ReferralStatus
  actor_id: string
  actor_name?: string | null
  event_time: string
  note?: string | null
}

export interface ReferralResponse {
  id: string
  case_id: string
  created_by: string
  status: ReferralStatus
  destination: string
  appointment_at?: string | null
  created_at: string
  updated_at: string
  events: ReferralEventResponse[]
}

export interface JourneyEventResponse {
  id: string
  event_type: string
  title: string
  description: string
  timestamp: string
  case_id?: string | null
  referral_id?: string | null
  status_badge?: string | null
}

export interface HealthResponse {
  status: string
  model_loaded: boolean
  model_name: string
  model_pathologies_count: number
  model_load_error: string | null
  preprocessing_version: string
}
