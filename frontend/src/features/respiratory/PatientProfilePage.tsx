import { useEffect, useState } from 'react'
import { ShieldCheck, User as UserIcon, CheckCircle2, XCircle, PhoneCall, Trash2, Plus } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'

interface ConsentItem {
  id: string
  scope: string
  consent_status: 'GRANTED' | 'REVOKED'
  granted_at: string
  revoked_at?: string | null
}

export default function PatientProfilePage() {
  const { user } = useAuth()
  const [consents, setConsents] = useState<ConsentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [age, setAge] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [allergies, setAllergies] = useState('')
  const [chronicConditions, setChronicConditions] = useState('')
  const [cityOrVillage, setCityOrVillage] = useState('')
  const [profileSaved, setProfileSaved] = useState(false)
  const [contacts, setContacts] = useState<Array<{ id: string; name: string; relationship: string; phone: string }>>([])
  const [contactName, setContactName] = useState('')
  const [contactRel, setContactRel] = useState('Family')
  const [contactPhone, setContactPhone] = useState('')

  const fetchConsents = async () => {
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const resp = await apiFetch('/api/v1/consents')
      if (!resp.ok) throw new Error('Unable to load consent records')
      setConsents(await resp.json())
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to load consent records')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchConsents()
    apiFetch('/api/v1/patient/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.profile) {
          setAge(data.profile.age ? String(data.profile.age) : '')
          setBloodGroup(data.profile.blood_group || '')
          setAllergies(data.profile.allergies || '')
          setChronicConditions(data.profile.chronic_conditions || '')
          setCityOrVillage(data.profile.city_or_village || '')
        }
      })
      .catch(() => {})
    apiFetch('/api/v1/patient/emergency-contacts')
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => Array.isArray(rows) && setContacts(rows))
      .catch(() => {})
  }, [user])

  const saveMedicalProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileSaved(false)
    const resp = await apiFetch('/api/v1/patient/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        age: age ? Number(age) : null,
        blood_group: bloodGroup || null,
        allergies,
        chronic_conditions: chronicConditions,
        city_or_village: cityOrVillage,
      }),
    })
    if (resp.ok) setProfileSaved(true)
  }

  const addEmergencyContact = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!contactName.trim() || !contactPhone.trim()) return
    const resp = await apiFetch('/api/v1/patient/emergency-contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: contactName.trim(),
        relationship: contactRel.trim() || 'Family',
        phone: contactPhone.trim(),
      }),
    })
    if (resp.ok) {
      const created = await resp.json()
      setContacts((prev) => [...prev, created])
      setContactName('')
      setContactPhone('')
    }
  }

  const removeEmergencyContact = async (id: string) => {
    const resp = await apiFetch(`/api/v1/patient/emergency-contacts/${id}`, { method: 'DELETE' })
    if (resp.ok) setContacts((prev) => prev.filter((c) => c.id !== id))
  }

  const toggleConsent = async (item: ConsentItem) => {
    if (!user) return
    setUpdatingId(item.id)
    setError(null)
    const nextStatus = item.consent_status === 'GRANTED' ? 'REVOKED' : 'GRANTED'
    try {
      const resp = await apiFetch(`/api/v1/consents/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consent_status: nextStatus }),
      })
      if (!resp.ok) throw new Error('Failed to update consent')
      await fetchConsents()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update consent')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-lg font-bold text-text-primary">Profile &amp; Consent</h1>
        <p className="text-xs text-text-secondary">
          Review your account details and manage clinical data sharing consent.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <UserIcon className="w-4 h-4 text-primary-blue" />
            Account Details
          </CardTitle>
          <CardDescription>Demonstration data account information.</CardDescription>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-text-muted font-semibold">Display Name</p>
            <p className="text-text-primary font-medium mt-0.5">{user?.display_name || '—'}</p>
          </div>
          <div>
            <p className="text-text-muted font-semibold">Email</p>
            <p className="text-text-primary font-mono mt-0.5">{user?.email || '—'}</p>
          </div>
          <div>
            <p className="text-text-muted font-semibold">Role</p>
            <Badge variant="outline" className="mt-1 uppercase">{user?.role || 'patient'}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <ShieldCheck className="w-4 h-4 text-teal-accent" />
            Clinical Consent Status
          </CardTitle>
          <CardDescription>
            Revoking respiratory consent immediately blocks clinician access to your respiratory cases.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && (
            <div className="p-3 rounded-input bg-emergency/10 border border-emergency/20 text-xs text-emergency">
              {error}
            </div>
          )}
          {loading ? (
            <p className="text-xs text-text-muted">Loading consent settings...</p>
          ) : consents.length === 0 ? (
            <p className="text-xs text-text-muted">No consent records found for this account.</p>
          ) : (
            consents.map((c) => {
              const granted = c.consent_status === 'GRANTED'
              return (
                <div
                  key={c.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-input border border-border bg-bg-base"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {granted ? (
                        <CheckCircle2 className="w-4 h-4 text-routine" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rejected" />
                      )}
                      <span className="text-xs font-bold text-text-primary uppercase">
                        {c.scope} Scope
                      </span>
                      <Badge variant={granted ? 'routine' : 'rejected'}>
                        {c.consent_status}
                      </Badge>
                    </div>
                    <p className="text-2xs text-text-muted">
                      Granted: {new Date(c.granted_at).toLocaleString()}
                      {c.revoked_at ? ` • Revoked: ${new Date(c.revoked_at).toLocaleString()}` : ''}
                    </p>
                  </div>
                  <Button
                    variant={granted ? 'outline' : 'default'}
                    size="sm"
                    disabled={updatingId === c.id}
                    onClick={() => toggleConsent(c)}
                  >
                    {updatingId === c.id
                      ? 'Updating...'
                      : granted
                        ? 'Revoke Consent'
                        : 'Grant Consent'}
                  </Button>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>

      {/* Patient Medical Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Medical Profile</CardTitle>
          <CardDescription>Optional baseline details shared only with your reviewing clinicians.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveMedicalProfile} className="grid sm:grid-cols-2 gap-3 text-xs">
            <input
              type="number"
              placeholder="Age"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-[#FFF4E9]"
            />
            <input
              type="text"
              placeholder="Blood Group (e.g. O+)"
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-[#FFF4E9]"
            />
            <input
              type="text"
              placeholder="Allergies"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              className="px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-[#FFF4E9]"
            />
            <input
              type="text"
              placeholder="Chronic Conditions (e.g. Asthma)"
              value={chronicConditions}
              onChange={(e) => setChronicConditions(e.target.value)}
              className="px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-[#FFF4E9]"
            />
            <input
              type="text"
              placeholder="City / Village"
              value={cityOrVillage}
              onChange={(e) => setCityOrVillage(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-[#FFF4E9]"
            />
            <div className="sm:col-span-2 flex items-center gap-3">
              <Button type="submit" size="sm" variant="violet">
                Save Medical Profile
              </Button>
              {profileSaved && <span className="text-emerald-700 font-semibold">Saved</span>}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Emergency Contacts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <PhoneCall className="w-4 h-4 text-[#FF796D]" />
            <span>Emergency Contacts</span>
          </CardTitle>
          <CardDescription>Trusted contacts saved to your account for quick access during urgent situations.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={addEmergencyContact} className="grid sm:grid-cols-4 gap-2 text-xs">
            <input
              type="text"
              required
              placeholder="Contact Name"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-[#FFF4E9]"
            />
            <input
              type="text"
              placeholder="Relationship"
              value={contactRel}
              onChange={(e) => setContactRel(e.target.value)}
              className="px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-[#FFF4E9]"
            />
            <input
              type="tel"
              required
              placeholder="Phone Number"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="px-3 py-2 rounded-[10px] border border-[#E8DDD4] bg-[#FFF4E9]"
            />
            <Button type="submit" size="sm" variant="secondary">
              <Plus className="w-3.5 h-3.5 mr-1" />
              <span>Add Contact</span>
            </Button>
          </form>

          {contacts.length === 0 ? (
            <p className="text-xs text-text-muted">No emergency contacts saved yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {contacts.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-[#25213F]">{c.name}</span>{' '}
                    <span className="text-text-muted">({c.relationship})</span> —{' '}
                    <a href={`tel:${c.phone}`} className="font-mono text-[#7765E8] underline">
                      {c.phone}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeEmergencyContact(c.id)}
                    className="p-1 text-text-muted hover:text-red-600"
                    aria-label="Delete contact"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
