import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Phone, ArrowLeft, ShieldAlert, UserCheck, Plus, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmergencyMap } from '@/features/respiratory/EmergencyMap'

interface EmergencyViewProps {
  reason?: string
  warningSign?: string
  onDismiss?: () => void
  country?: string
  emergencyNumber?: string
}

interface TrustedContact {
  name: string
  phone: string
}

const STORAGE_KEY_TRUSTED = 'responda_trusted_contact'
const STORAGE_KEY_HOSPITAL = 'responda_hospital_contact'

function loadContact(key: string): TrustedContact | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.name && parsed?.phone) return parsed
    return null
  } catch {
    return null
  }
}

/**
 * Static, zero-animation Emergency Assistance screen.
 * Works completely offline without login, backend, or AI.
 */
export default function EmergencyView({
  reason,
  warningSign,
  onDismiss,
  country = 'India',
  emergencyNumber = '112',
}: EmergencyViewProps) {
  const activeReason = reason || warningSign
  const [trustedContact, setTrustedContact] = useState<TrustedContact | null>(() => loadContact(STORAGE_KEY_TRUSTED))
  const [hospitalContact, setHospitalContact] = useState<TrustedContact | null>(() => loadContact(STORAGE_KEY_HOSPITAL))
  const [editingType, setEditingType] = useState<'trusted' | 'hospital' | null>(null)
  const [draftName, setDraftName] = useState('')
  const [draftPhone, setDraftPhone] = useState('')

  const startEdit = (type: 'trusted' | 'hospital') => {
    const existing = type === 'trusted' ? trustedContact : hospitalContact
    setDraftName(existing?.name || '')
    setDraftPhone(existing?.phone || '')
    setEditingType(type)
  }

  const saveContact = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingType || !draftName.trim() || !draftPhone.trim()) return
    const next = { name: draftName.trim(), phone: draftPhone.trim() }
    try {
      localStorage.setItem(editingType === 'trusted' ? STORAGE_KEY_TRUSTED : STORAGE_KEY_HOSPITAL, JSON.stringify(next))
    } catch {
      // Ignore storage errors
    }
    if (editingType === 'trusted') setTrustedContact(next)
    else setHospitalContact(next)
    setEditingType(null)
  }

  return (
    <div
      className="min-h-screen bg-[#FFF4E9] text-[#25213F] flex flex-col justify-start p-4 sm:p-8"
      role="alert"
      aria-live="assertive"
    >
      <div className="max-w-5xl w-full mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4">
          {onDismiss ? (
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#25213F] hover:text-emergency"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Go back</span>
            </button>
          ) : (
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#25213F] hover:text-emergency">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Return to RESPONDA</span>
            </Link>
          )}
          <span className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-emergency/10 text-emergency border border-emergency/25">
            Offline-Ready Emergency Assistance
          </span>
        </div>

        {/* Primary Urgent Banner */}
        <div className="rounded-[24px] bg-white border-2 border-emergency shadow-card p-6 sm:p-8 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emergency text-white flex items-center justify-center shrink-0">
                <AlertTriangle className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h1 className="font-heading text-xl sm:text-2xl font-extrabold text-[#25213F]">
                  Need urgent help?
                </h1>
                <p className="text-sm text-[#524D6E]">
                  Find nearby medical facilities and access emergency assistance.
                </p>
                {activeReason && (
                  <p className="text-xs font-bold text-emergency pt-1">
                    Reported warning sign: {activeReason}
                  </p>
                )}
              </div>
            </div>

            <a
              href={`tel:${emergencyNumber}`}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-[14px] bg-emergency text-white font-heading font-bold text-base hover:bg-[#B42318] transition-colors shrink-0"
            >
              <Phone className="w-5 h-5" aria-hidden="true" />
              <span>Call Emergency Services — {emergencyNumber} ({country})</span>
            </a>
          </div>

          {/* Concise Medically Responsible Guidance */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-[#E8DDD4] text-xs text-[#25213F]">
            <div className="p-3 rounded-[12px] bg-[#FFE5DA]/60 border border-[#FF796D]/40 font-medium">
              Call {emergencyNumber} immediately in a medical emergency.
            </div>
            <div className="p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4]">
              Seek immediate professional care for severe breathing difficulty or chest pain.
            </div>
            <div className="p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4]">
              Follow instructions from emergency dispatchers.
            </div>
            <div className="p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4]">
              Do not delay emergency care to use RESPONDA or MindSpace.
            </div>
          </div>
        </div>

        {/* Emergency Contacts Panel */}
        <div className="rounded-[22px] bg-white border border-[#E8DDD4] shadow-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-md font-bold text-[#25213F]">
                Emergency Contacts
              </h2>
              <p className="text-[11px] text-[#524D6E]">
                Personal contacts are stored locally in your browser only. Official emergency services are clearly separated.
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {/* Official 112 */}
            <div className="p-4 rounded-[16px] bg-emergency/5 border border-emergency/30 flex flex-col justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emergency">
                  Official Emergency Number
                </span>
                <p className="text-sm font-bold text-[#25213F] mt-1">National Emergency ({country})</p>
                <p className="font-mono text-lg font-extrabold text-emergency">{emergencyNumber}</p>
              </div>
              <a
                href={`tel:${emergencyNumber}`}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-[10px] bg-emergency text-white text-xs font-bold hover:bg-[#B42318]"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Call {emergencyNumber}</span>
              </a>
              <a
                href="tel:108"
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-[10px] bg-white border border-emergency/40 text-emergency text-xs font-bold hover:bg-emergency/10"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Call Ambulance — 108</span>
              </a>
            </div>

            {/* User Trusted Contact */}
            <div className="p-4 rounded-[16px] bg-[#FFF4E9] border border-[#E8DDD4] flex flex-col justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#7765E8]">
                  Personal Trusted Contact
                </span>
                {trustedContact ? (
                  <>
                    <p className="text-sm font-bold text-[#25213F] mt-1">{trustedContact.name}</p>
                    <p className="font-mono text-xs text-[#524D6E]">{trustedContact.phone}</p>
                  </>
                ) : (
                  <p className="text-xs text-[#524D6E] mt-1">No personal contact configured yet.</p>
                )}
              </div>
              <div className="flex gap-2">
                {trustedContact && (
                  <a
                    href={`tel:${trustedContact.phone}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-[10px] bg-[#25213F] text-white text-xs font-semibold"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Call</span>
                  </a>
                )}
                <Button type="button" variant="outline" size="sm" onClick={() => startEdit('trusted')}>
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{trustedContact ? 'Edit' : 'Add Contact'}</span>
                </Button>
              </div>
            </div>

            {/* User Hospital Contact */}
            <div className="p-4 rounded-[16px] bg-[#FFF4E9] border border-[#E8DDD4] flex flex-col justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#524D6E]">
                  Preferred Hospital Contact
                </span>
                {hospitalContact ? (
                  <>
                    <p className="text-sm font-bold text-[#25213F] mt-1">{hospitalContact.name}</p>
                    <p className="font-mono text-xs text-[#524D6E]">{hospitalContact.phone}</p>
                  </>
                ) : (
                  <p className="text-xs text-[#524D6E] mt-1">No preferred hospital number saved.</p>
                )}
              </div>
              <div className="flex gap-2">
                {hospitalContact && (
                  <a
                    href={`tel:${hospitalContact.phone}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-[10px] bg-[#25213F] text-white text-xs font-semibold"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Call</span>
                  </a>
                )}
                <Button type="button" variant="outline" size="sm" onClick={() => startEdit('hospital')}>
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{hospitalContact ? 'Edit' : 'Add Hospital'}</span>
                </Button>
              </div>
            </div>
          </div>

          {editingType && (
            <form onSubmit={saveContact} className="p-4 rounded-[14px] bg-[#EAE6FD]/50 border border-[#7765E8]/30 flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 w-full">
                <label className="block text-[11px] font-bold text-[#25213F] mb-1">
                  {editingType === 'trusted' ? 'Contact Name' : 'Hospital Name'}
                </label>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder={editingType === 'trusted' ? 'e.g. Family Member' : 'e.g. City General Hospital'}
                  className="w-full px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-white text-xs"
                />
              </div>
              <div className="flex-1 w-full">
                <label className="block text-[11px] font-bold text-[#25213F] mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={draftPhone}
                  onChange={(e) => setDraftPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="w-full px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-white text-xs"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="default" size="sm">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Save</span>
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditingType(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Interactive Live Hospital Map */}
        <div className="rounded-[22px] bg-white border border-[#E8DDD4] shadow-card p-6">
          <EmergencyMap />
        </div>

        <p className="text-center text-[11px] text-[#524D6E] flex items-center justify-center gap-1.5 pb-4">
          <ShieldAlert className="w-3.5 h-3.5 text-emergency" aria-hidden="true" />
          <span>RESPONDA is not a medical device and never replaces emergency medical services.</span>
        </p>
      </div>
    </div>
  )
}
