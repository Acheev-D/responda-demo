import { useEffect, useState } from 'react'
import { Calendar, Clock, Stethoscope, CheckCircle2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiFetch } from '@/lib/api'
import { useLanguage } from '@/lib/i18n'

interface ClinicianOption {
  id: string
  display_name: string
  email: string
}

interface AppointmentItem {
  id: string
  clinician_id: string
  clinician_name: string
  appointment_date: string
  time_slot: string
  reason: string
  status: string
  notes: string | null
}

const TIME_SLOTS = ['09:30 AM', '10:30 AM', '11:30 AM', '02:30 PM', '04:00 PM']

export default function AppointmentsPage() {
  const { t } = useLanguage()
  const [clinicians, setClinicians] = useState<ClinicianOption[]>([])
  const [appointments, setAppointments] = useState<AppointmentItem[]>([])
  const [clinicianId, setClinicianId] = useState('')
  const [date, setDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 2)
    return d.toISOString().slice(0, 10)
  })
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[1])
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const loadData = async () => {
    const [cRes, aRes] = await Promise.all([
      apiFetch('/api/v1/patient/clinicians'),
      apiFetch('/api/v1/patient/appointments'),
    ])
    if (cRes.ok) {
      const clins = await cRes.json()
      setClinicians(clins)
      if (clins.length > 0 && !clinicianId) setClinicianId(clins[0].id)
    }
    if (aRes.ok) {
      setAppointments(await aRes.json())
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clinicianId || !reason.trim()) return
    setSubmitting(true)
    setMessage(null)
    try {
      const res = await apiFetch('/api/v1/patient/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clinician_id: clinicianId,
          appointment_date: date,
          time_slot: timeSlot,
          reason: reason.trim(),
        }),
      })
      if (res.ok) {
        setReason('')
        setMessage(t('Appointment requested successfully.', 'अपॉइंटमेंट सफलतापूर्वक बुक किया गया।'))
        await loadData()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const updateAppointment = async (id: string, status: string, nextDate?: string) => {
    const res = await apiFetch(`/api/v1/patient/appointments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        appointment_date: nextDate,
      }),
    })
    if (res.ok) await loadData()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#25213F]">
          {t('Appointment Management', 'अपॉइंटमेंट प्रबंधन')}
        </h1>
        <p className="text-xs text-[#524D6E]">
          {t(
            'Request consultations with RESPONDA clinicians, reschedule dates, or cancel upcoming visits.',
            'डॉक्टर से परामर्श बुक करें, समय बदलें या अपॉइंटमेंट रद्द करें।',
          )}
        </p>
      </div>

      {/* Request Form */}
      <form onSubmit={handleBook} className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-4 shadow-card">
        <h2 className="font-heading text-base font-bold text-[#25213F]">
          {t('Request an Appointment', 'नया अपॉइंटमेंट बुक करें')}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#25213F] mb-1">
              {t('Select Clinician', 'डॉक्टर चुनें')}
            </label>
            <select
              value={clinicianId}
              onChange={(e) => setClinicianId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
            >
              {clinicians.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.display_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#25213F] mb-1">
              {t('Preferred Date', 'तारीख')}
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#25213F] mb-1">
              {t('Time Slot', 'समय')}
            </label>
            <select
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              className="w-full px-3 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#25213F] mb-1">
            {t('Reason for Visit', 'परामर्श का कारण')}
          </label>
          <input
            type="text"
            required
            minLength={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('e.g. Persistent cough follow-up or skin rash review', 'उदा. खांसी की जांच या त्वचा परामर्श')}
            className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] text-sm"
          />
        </div>

        {message && (
          <p className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>{message}</span>
          </p>
        )}

        <Button type="submit" variant="violet" disabled={submitting || !clinicianId}>
          <Calendar className="w-4 h-4 mr-1.5" />
          <span>{submitting ? t('Submitting...', 'भेजा जा रहा है...') : t('Request Appointment', 'अपॉइंटमेंट भेजें')}</span>
        </Button>
      </form>

      {/* Appointments List */}
      <section className="bg-surface border border-[#E6DFEE] rounded-[22px] p-6 space-y-4">
        <h2 className="font-heading text-base font-bold text-[#25213F]">
          {t('Upcoming & Past Appointments', 'आपके अपॉइंटमेंट')}
        </h2>

        {appointments.length === 0 ? (
          <p className="text-xs text-[#524D6E]">
            {t('No appointments scheduled yet.', 'अभी कोई अपॉइंटमेंट नहीं है।')}
          </p>
        ) : (
          <div className="space-y-3">
            {appointments.map((appt) => (
              <div
                key={appt.id}
                className="p-4 rounded-[16px] bg-[#FFF9F3] border border-[#E6DFEE] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-[#7765E8]" />
                    <span className="font-heading text-sm font-bold text-[#25213F]">{appt.clinician_name}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAE4FF] text-[#25213F]">
                      {appt.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#524D6E] flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {appt.appointment_date} • {appt.time_slot}
                    </span>
                  </p>
                  <p className="text-xs text-[#25213F]">{appt.reason}</p>
                </div>

                {appt.status !== 'CANCELLED' && appt.status !== 'COMPLETED' && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const next = new Date(appt.appointment_date)
                        next.setDate(next.getDate() + 1)
                        updateAppointment(appt.id, 'RESCHEDULED', next.toISOString().slice(0, 10))
                      }}
                    >
                      {t('Reschedule +1 Day', '1 दिन आगे बढ़ाएं')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600"
                      onClick={() => updateAppointment(appt.id, 'CANCELLED')}
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1" />
                      <span>{t('Cancel', 'रद्द करें')}</span>
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
