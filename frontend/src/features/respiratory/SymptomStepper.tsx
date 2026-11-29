import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'motion/react'
import {
  AlertTriangle,
  Upload,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Shield,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import EmergencyView from '@/features/respiratory/EmergencyView'
import { apiFetch } from '@/lib/api'
import { JourneyStoryBar } from '@/components/story/JourneyStoryBar'
import { QualityCheckItem, QualityStatus } from '@/types'

const EMERGENCY_QUESTIONS = [
  'Severe difficulty breathing (struggling for every breath)',
  'Inability to speak in full sentences because of breathlessness',
  'Blue or grey tinge on lips, tongue, or face',
  'Severe, crushing, or persistent chest pain',
  'New confusion, drowsiness, or difficulty waking up',
  'Coughing up significant amounts of blood',
]

const AGE_GROUPS = ['Under 18', '18–39', '40–64', '65+']

export default function SymptomStepper() {
  const navigate = useNavigate()

  // Stepper state: 1: Emergency check, 2: Symptoms, 3: X-ray upload, 4: Review
  const [step, setStep] = useState<number>(1)
  const [emergencyTriggered, setEmergencyTriggered] = useState<string | null>(null)

  // Form state
  const [ageGroup, setAgeGroup] = useState<string>('18–39')
  const [cough, setCough] = useState<boolean>(true)
  const [fever, setFever] = useState<boolean>(false)
  const [chestDiscomfort, setChestDiscomfort] = useState<boolean>(false)
  const [breathingDifficulty, setBreathingDifficulty] = useState<'None' | 'Mild' | 'Severe'>('None')
  const [duration, setDuration] = useState<string>('3–5 days')
  const [notes, setNotes] = useState<string>('')

  // Upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [orientationConfirmed, setOrientationConfirmed] = useState<boolean>(false)

  // Submission & Quality Gate state
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submittedCaseId, setSubmittedCaseId] = useState<string | null>(null)
  const [gateStatus, setGateStatus] = useState<QualityStatus | null>(null)
  const [gateChecks, setGateChecks] = useState<QualityCheckItem[]>([])
  const [gateReasons, setGateReasons] = useState<string[]>([])
  const [analysisDisplay, setAnalysisDisplay] = useState<string | null>(null)

  // Autosave / restore draft from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('responda_symptom_draft')
    if (saved) {
      try {
        const draft = JSON.parse(saved)
        if (draft.ageGroup) setAgeGroup(draft.ageGroup)
        if (draft.breathingDifficulty) setBreathingDifficulty(draft.breathingDifficulty)
        if (draft.duration) setDuration(draft.duration)
        if (draft.notes) setNotes(draft.notes)
      } catch {
        // Ignore corrupted draft
      }
    }
  }, [])

  useEffect(() => {
    const draft = { ageGroup, cough, fever, chestDiscomfort, breathingDifficulty, duration, notes }
    localStorage.setItem('responda_symptom_draft', JSON.stringify(draft))
  }, [ageGroup, cough, fever, chestDiscomfort, breathingDifficulty, duration, notes])

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      if (file.size > 10 * 1024 * 1024) {
        alert('File size exceeds 10 MB limit.')
        return
      }
      setSelectedFile(file)
      setPreviewUrl(URL.createObjectURL(file))
    }
  }

  // Handle Submission
  const handleSubmit = async () => {
    setSubmitting(true)
    setSubmitError(null)

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }

      let caseId = submittedCaseId
      if (!caseId) {
        // 1. Create case with symptoms
        const casePayload = {
          symptoms: {
            age_group: ageGroup,
            cough,
            fever,
            chest_discomfort: chestDiscomfort,
            breathing_difficulty: breathingDifficulty,
            duration,
            relevant_history: notes,
          },
          emergency_flags: [],
        }

        const caseResp = await apiFetch('/api/v1/cases', {
          method: 'POST',
          headers,
          body: JSON.stringify(casePayload),
        })

        if (!caseResp.ok) {
          const err = await caseResp.json()
          throw new Error(err.detail || 'Failed to submit case.')
        }

        const caseData = await caseResp.json()
        caseId = caseData.id
        setSubmittedCaseId(caseId)
      }

      // 2. Upload image if selected
      if (selectedFile && caseId) {
        const formData = new FormData()
        formData.append('file', selectedFile)

        const imgResp = await apiFetch(`/api/v1/cases/${caseId}/image`, {
          method: 'POST',
          body: formData,
        })

        if (!imgResp.ok) {
          const imgErr = await imgResp.json()
          throw new Error(imgErr.detail || 'Image upload failed.')
        }

        const imgData = await imgResp.json()
        setGateStatus(imgData.image_quality_status || null)
        setGateChecks(imgData.quality_checks || [])
        setGateReasons(imgData.quality_reasons || [])

        // 3. If ACCEPTED, trigger real TorchXRayVision analysis (patient receives no scores)
        if (imgData.image_quality_status === 'ACCEPTED' && imgData.image_id) {
          const anaResp = await apiFetch(`/api/v1/images/${imgData.image_id}/analyse`, {
            method: 'POST',
          })
          if (anaResp.ok) {
            const anaData = await anaResp.json()
            setAnalysisDisplay(anaData.status_display)
          }
        }

        localStorage.removeItem('responda_symptom_draft')
        setStep(5) // Show Quality Gate result & confirmation screen
        return
      }

      // No image attached -> go directly to dashboard
      localStorage.removeItem('responda_symptom_draft')
      navigate('/patient/overview')
    } catch (err: any) {
      setSubmitError(err.message || 'Submission failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // If user selected any emergency warning sign, display EmergencyView immediately
  if (emergencyTriggered) {
    return (
      <EmergencyView
        warningSign={emergencyTriggered}
        onDismiss={() => setEmergencyTriggered(null)}
      />
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <JourneyStoryBar activeStage={step === 5 ? 4 : step === 3 ? 2 : 1} compact />
      {/* ── Stepper Navigation Header ── */}
      <div className="bg-surface rounded-card p-4 border border-border shadow-card">
        <div className="flex items-center justify-between mb-3 text-xs font-semibold">
          <span className="text-text-primary">Step {step} of 4</span>
          <span className="text-text-muted">
            {step === 1 && 'Safety Screening'}
            {step === 2 && 'Respiratory Symptoms'}
            {step === 3 && 'Chest X-ray (Optional)'}
            {step === 4 && 'Review & Submit'}
          </span>
        </div>
        {/* Animated Progress Bar */}
        <div className="h-2 w-full bg-soft-blue-grey rounded-chip overflow-hidden">
          <motion.div
            className="h-full bg-primary-blue rounded-chip"
            initial={{ width: '25%' }}
            animate={{ width: `${(step / 4) * 100}%` }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* ── STEP 1: Emergency Questions First ── */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-emergency mb-1">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <CardTitle className="text-emergency">Safety Screening First</CardTitle>
            </div>
            <CardDescription>
              Before recording symptoms, please confirm you are not experiencing any critical warning signs.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-text-secondary font-medium">
              Are you currently experiencing any of the following? (Selecting any item immediately routes to verified emergency care):
            </p>

            <div className="space-y-2">
              {EMERGENCY_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setEmergencyTriggered(q)}
                  className="w-full text-left p-3.5 rounded-input border border-border hover:border-emergency hover:bg-emergency/5 transition-all text-xs font-semibold text-text-primary flex items-center justify-between group"
                >
                  <span>{q}</span>
                  <AlertTriangle className="w-4 h-4 text-border group-hover:text-emergency shrink-0 ml-2" />
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-border flex items-center justify-between">
              <p className="text-2xs text-text-muted">
                None of these apply? Proceed to symptom questions.
              </p>
              <Button onClick={() => setStep(2)} className="gap-2">
                <span>No, I am safe — Continue</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── STEP 2: Symptoms Form ── */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Respiratory Symptoms</CardTitle>
            <CardDescription>
              Help your care team understand your current respiratory symptoms.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Age Group */}
            <div>
              <label className="block text-xs font-bold text-text-primary mb-2">Age Group</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {AGE_GROUPS.map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setAgeGroup(grp)}
                    className={`py-2.5 px-3 rounded-input text-xs font-semibold border transition-all ${
                      ageGroup === grp
                        ? 'border-primary-blue bg-primary-blue/10 text-primary-blue'
                        : 'border-border bg-surface text-text-secondary hover:bg-soft-blue-grey'
                    }`}
                  >
                    {grp}
                  </button>
                ))}
              </div>
              {ageGroup === 'Under 18' && (
                <p className="text-2xs text-manual-review font-medium mt-1.5">
                  ℹ️ Under-18 cases are automatically routed to manual clinician review per responsible AI guidelines.
                </p>
              )}
            </div>

            {/* Breathing difficulty */}
            <div>
              <label className="block text-xs font-bold text-text-primary mb-2">Breathing Difficulty</label>
              <div className="grid grid-cols-3 gap-2">
                {(['None', 'Mild', 'Severe'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      if (lvl === 'Severe') {
                        setEmergencyTriggered('Severe breathing difficulty reported')
                      } else {
                        setBreathingDifficulty(lvl)
                      }
                    }}
                    className={`py-2.5 px-3 rounded-input text-xs font-semibold border transition-all ${
                      breathingDifficulty === lvl
                        ? 'border-primary-blue bg-primary-blue/10 text-primary-blue'
                        : 'border-border bg-surface text-text-secondary hover:bg-soft-blue-grey'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick symptom toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex items-center gap-2 p-3 rounded-input border border-border bg-surface cursor-pointer hover:bg-soft-blue-grey">
                <input
                  type="checkbox"
                  checked={cough}
                  onChange={(e) => setCough(e.target.checked)}
                  className="rounded text-primary-blue focus:ring-primary-blue w-4 h-4"
                />
                <span className="text-xs font-medium text-text-primary">Cough present</span>
              </label>

              <label className="flex items-center gap-2 p-3 rounded-input border border-border bg-surface cursor-pointer hover:bg-soft-blue-grey">
                <input
                  type="checkbox"
                  checked={fever}
                  onChange={(e) => setFever(e.target.checked)}
                  className="rounded text-primary-blue focus:ring-primary-blue w-4 h-4"
                />
                <span className="text-xs font-medium text-text-primary">Fever / Chills</span>
              </label>

              <label className="flex items-center gap-2 p-3 rounded-input border border-border bg-surface cursor-pointer hover:bg-soft-blue-grey">
                <input
                  type="checkbox"
                  checked={chestDiscomfort}
                  onChange={(e) => setChestDiscomfort(e.target.checked)}
                  className="rounded text-primary-blue focus:ring-primary-blue w-4 h-4"
                />
                <span className="text-xs font-medium text-text-primary">Chest discomfort</span>
              </label>
            </div>

            {/* Duration */}
            <div>
              <label className="block text-xs font-bold text-text-primary mb-1.5">Symptom Duration</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 4 days, 2 weeks"
                className="w-full px-3 py-2 text-xs rounded-input border border-border focus:ring-2 focus:ring-primary-blue outline-none"
              />
            </div>

            {/* Notes */}
            <div>
              <label className="block text-xs font-bold text-text-primary mb-1.5">
                Relevant Medical History (Optional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Asthma, COPD, allergies, recent medications, etc."
                className="w-full px-3 py-2 text-xs rounded-input border border-border focus:ring-2 focus:ring-primary-blue outline-none"
              />
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-border flex justify-between">
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back
              </Button>
              <Button onClick={() => setStep(3)}>
                Next: Chest X-ray (Optional)
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── STEP 3: X-ray Upload (Optional) ── */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Let&apos;s begin with your image.</CardTitle>
              <Badge variant="outline">Optional</Badge>
            </div>
            <CardDescription>
              If you have a digital chest X-ray image (frontal PA/AP view), you may upload it here.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Animated Airflow Drag-and-Drop Upload Box */}
            <div
              onDragOver={(e) => {
                e.preventDefault()
              }}
              onDrop={(e) => {
                e.preventDefault()
                const file = e.dataTransfer.files?.[0]
                if (file) {
                  if (file.size > 10 * 1024 * 1024) {
                    alert('File size exceeds 10 MB limit.')
                    return
                  }
                  setSelectedFile(file)
                  setPreviewUrl(URL.createObjectURL(file))
                }
              }}
              className="relative overflow-hidden border-2 border-dashed border-[#A9C9B6] hover:border-[#28A77A] rounded-[22px] p-6 text-center transition-all bg-gradient-to-b from-[#DDF5E8]/35 to-[#F8F8F0]"
            >
              {previewUrl ? (
                <div className="space-y-4">
                  <div className="relative inline-block">
                    <img
                      src={previewUrl}
                      alt="Uploaded Chest X-ray preview"
                      className="max-h-64 rounded-input border border-border mx-auto shadow-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null)
                        setPreviewUrl(null)
                      }}
                      className="absolute -top-2 -right-2 bg-emergency text-white rounded-full p-1 shadow-md hover:bg-red-700"
                      aria-label="Remove image"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs font-semibold text-text-primary">
                    {selectedFile?.name} ({(selectedFile!.size / (1024 * 1024)).toFixed(2)} MB)
                  </p>

                  <label className="flex items-center justify-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orientationConfirmed}
                      onChange={(e) => setOrientationConfirmed(e.target.checked)}
                      className="rounded text-primary-blue focus:ring-primary-blue w-4 h-4"
                    />
                    <span className="text-xs text-text-secondary">
                      I confirm this is a frontal chest view upright.
                    </span>
                  </label>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center cursor-pointer py-4">
                  <div className="w-12 h-12 rounded-full bg-primary-blue/10 flex items-center justify-center text-primary-blue mb-3">
                    <Upload className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-semibold text-text-primary mb-1">
                    Click to choose file, or drag and drop
                  </span>
                  <span className="text-2xs text-text-muted mb-3">
                    JPEG or PNG format, up to 10 MB. EXIF metadata will be stripped.
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <Button variant="outline" size="sm" type="button">
                    Browse Files
                  </Button>
                </label>
              )}
            </div>

            {/* Gate notice */}
            <div className="bg-soft-blue-grey/60 p-3.5 rounded-input text-2xs text-text-secondary space-y-1">
              <p className="font-semibold text-text-primary flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-primary-blue" />
                Technical Quality Gate Notice:
              </p>
              <p>
                Every upload undergoes technical quality validation (resolution, brightness, contrast, blur).
                Non-medical or degraded photos are rejected before AI inference.
              </p>
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-border flex justify-between">
              <Button variant="outline" onClick={() => setStep(2)}>
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back
              </Button>
              <Button onClick={() => setStep(4)}>
                Next: Review & Submit
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── STEP 4: Review & Submit ── */}
      {step === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Review Your Health Check Submission</CardTitle>
            <CardDescription>
              Please verify your symptoms before submitting to your clinical queue.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {submitError && (
              <div className="p-3 bg-emergency/10 border border-emergency/20 text-emergency text-xs rounded-input font-medium">
                {submitError}
              </div>
            )}

            <div className="bg-bg-base p-4 rounded-input space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-text-muted">Age Group:</span>
                <span className="font-semibold text-text-primary">{ageGroup}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-text-muted">Breathing Difficulty:</span>
                <span className="font-semibold text-text-primary">{breathingDifficulty}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-text-muted">Cough:</span>
                <span className="font-semibold text-text-primary">{cough ? 'Yes' : 'No'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-text-muted">Fever:</span>
                <span className="font-semibold text-text-primary">{fever ? 'Yes' : 'No'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-text-muted">Chest Discomfort:</span>
                <span className="font-semibold text-text-primary">{chestDiscomfort ? 'Yes' : 'No'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border">
                <span className="text-text-muted">Duration:</span>
                <span className="font-semibold text-text-primary">{duration}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-text-muted">X-ray Attached:</span>
                <span className="font-semibold text-text-primary">
                  {selectedFile ? `${selectedFile.name}` : 'None'}
                </span>
              </div>
            </div>

            <div className="bg-teal-accent/5 p-3 rounded-input border border-teal-accent/20 text-2xs text-text-secondary">
              <p className="font-semibold text-teal-accent mb-0.5">What happens next?</p>
              <p>Your case is assigned to the clinical queue. A qualified clinician will review your evidence.</p>
            </div>

            <div className="pt-4 border-t border-border flex justify-between">
              <Button variant="outline" onClick={() => setStep(3)} disabled={submitting}>
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Back
              </Button>
              <Button onClick={handleSubmit} disabled={submitting} className="gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'Submitting & Checking Quality...' : 'Submit Health Check'}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── STEP 5: Quality Gate Result (Animated Checklist) ── */}
      {step === 5 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Technical Image Quality Gate</CardTitle>
              {gateStatus === 'ACCEPTED' && <Badge variant="routine">Accepted</Badge>}
              {gateStatus === 'REVIEW_REQUIRED' && <Badge variant="manual">Manual Review</Badge>}
              {gateStatus === 'REJECTED' && <Badge variant="rejected">Rejected</Badge>}
            </div>
            <CardDescription>
              Engineering checks verify technical suitability before any AI analysis runs.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Animated tick-by-tick checklist */}
            <div className="space-y-2">
              {gateChecks.map((chk, idx) => (
                <motion.div
                  key={chk.name}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.12 }}
                  className="flex items-start justify-between p-3 rounded-input border border-border bg-bg-base text-xs"
                >
                  <div className="flex items-start gap-2.5">
                    {chk.status === 'PASS' && (
                      <CheckCircle2 className="w-4 h-4 text-routine shrink-0 mt-0.5" />
                    )}
                    {chk.status === 'WARN' && (
                      <AlertCircle className="w-4 h-4 text-priority shrink-0 mt-0.5" />
                    )}
                    {chk.status === 'FAIL' && (
                      <XCircle className="w-4 h-4 text-rejected shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold text-text-primary">{chk.name}</p>
                      <p className="text-2xs text-text-secondary">{chk.detail}</p>
                    </div>
                  </div>
                  <span className="font-mono text-2xs font-bold text-text-muted">{chk.status}</span>
                </motion.div>
              ))}
            </div>

            {gateStatus === 'REJECTED' && (
              <div className="p-4 rounded-input bg-rejected/10 border border-rejected/20 text-xs text-rejected space-y-2">
                <p className="font-bold">Image rejected — no AI analysis was performed.</p>
                <ul className="list-disc list-inside text-2xs space-y-0.5">
                  {gateReasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <p className="text-2xs text-text-secondary pt-1">
                  You can upload a clearer chest X-ray image or proceed without an image.
                </p>
              </div>
            )}

            {gateStatus === 'ACCEPTED' && (
              <div className="p-4 rounded-input bg-routine/10 border border-routine/20 text-xs text-text-primary space-y-1">
                <p className="font-bold text-routine">Image accepted</p>
                <p className="text-2xs text-text-secondary">
                  {analysisDisplay || 'Your submission and image have been routed to your clinician for review.'}
                </p>
              </div>
            )}

            {gateStatus === 'REVIEW_REQUIRED' && (
              <div className="p-4 rounded-input bg-manual-review/10 border border-manual-review/20 text-xs text-text-primary space-y-1">
                <p className="font-bold text-manual-review">Manual clinician review required</p>
                <p className="text-2xs text-text-secondary">
                  Automated AI analysis was skipped. Your image has been preserved for a qualified clinician to inspect directly.
                </p>
              </div>
            )}

            <div className="pt-4 border-t border-border flex justify-between">
              {gateStatus === 'REJECTED' ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedFile(null)
                    setPreviewUrl(null)
                    setStep(3)
                  }}
                >
                  <ArrowLeft className="w-4 h-4 mr-1.5" />
                  Retry Upload
                </Button>
              ) : (
                <div />
              )}
              <Button onClick={() => navigate('/patient/overview')}>
                Go to Dashboard
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
