import { useEffect, useState } from 'react'
import { MapPin, PhoneCall, WifiOff, Building2 } from 'lucide-react'
import { EmergencyMap } from '@/features/respiratory/EmergencyMap'
import { useOffline } from '@/lib/communitySync'
import { useLanguage } from '@/lib/i18n'
import { CachedFacility, getCachedFacilities, saveCachedFacilities } from '@/lib/offlineDb'

const DEMO_OFFLINE_FACILITIES: CachedFacility[] = [
  {
    id: 'demo-phc-1',
    name: 'Primary Health Centre (PHC) — Community Demo',
    type: 'PHC',
    lat: 23.2156,
    lon: 77.0844,
    address: 'Block Road, Rural Health Sector (Demonstration cache)',
    cached_at: new Date().toISOString(),
  },
  {
    id: 'demo-chc-1',
    name: 'Community Health Centre (CHC) — 24x7 Triage',
    type: 'CHC',
    lat: 23.229,
    lon: 77.112,
    address: 'Tehsil Main Road (Demonstration cache)',
    cached_at: new Date().toISOString(),
  },
  {
    id: 'demo-dh-1',
    name: 'District Hospital Emergency & X-Ray Unit',
    type: 'District Hospital',
    lat: 23.2599,
    lon: 77.4126,
    address: 'District Headquarters (Demonstration cache)',
    cached_at: new Date().toISOString(),
  },
]

export default function AshaFacilitiesPage() {
  const { isOnline } = useOffline()
  const { t } = useLanguage()
  const [facilityFilter, setFacilityFilter] = useState<string>('All')
  const [cachedFacilities, setCachedFacilities] = useState<CachedFacility[]>([])

  useEffect(() => {
    getCachedFacilities()
      .then(async (items) => {
        if (items.length === 0) {
          await saveCachedFacilities(DEMO_OFFLINE_FACILITIES)
          setCachedFacilities(DEMO_OFFLINE_FACILITIES)
        } else {
          setCachedFacilities(items)
        }
      })
      .catch(() => setCachedFacilities(DEMO_OFFLINE_FACILITIES))
  }, [])

  const filteredCached =
    facilityFilter === 'All'
      ? cachedFacilities
      : cachedFacilities.filter((f) => f.type.toLowerCase().includes(facilityFilter.toLowerCase()))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#25213F]">
            {t('Healthcare Facility Navigator', 'स्वास्थ्य केंद्र नेविगेटर')}
          </h1>
          <p className="text-xs text-[#524D6E]">
            {t(
              'Locate nearby PHCs, CHCs, and District Hospitals. Live map uses OpenStreetMap when online.',
              'नजदीकी PHC, CHC और जिला अस्पताल खोजें। ऑनलाइन होने पर लाइव मैप उपलब्ध रहता है।',
            )}
          </p>
        </div>
        <a
          href="tel:112"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[12px] bg-[#FF796D] text-white text-xs font-semibold hover:bg-[#f0675b]"
        >
          <PhoneCall className="w-4 h-4" />
          <span>{t('Call 112 Emergency', '112 आपातकालीन कॉल')}</span>
        </a>
      </div>

      {/* Facility Tier Guide */}
      <div className="flex flex-wrap gap-2">
        {['All', 'PHC', 'CHC', 'District Hospital'].map((tier) => (
          <button
            key={tier}
            type="button"
            onClick={() => setFacilityFilter(tier)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              facilityFilter === tier
                ? 'bg-[#25213F] text-white border-[#25213F]'
                : 'bg-surface text-[#524D6E] border-[#E6DFEE]'
            }`}
          >
            {tier}
          </button>
        ))}
      </div>

      {isOnline ? (
        <EmergencyMap />
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-[18px] p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
            <WifiOff className="w-4 h-4" />
            <span>{t('Offline Cached Facility Directory', 'ऑफ़लाइन सेव स्वास्थ्य केंद्र सूची')}</span>
          </div>
          <p className="text-xs text-amber-800">
            {t(
              'Live OpenStreetMap search is unavailable offline. Cached directory entries below may be outdated; verify before travel or call 112 in emergencies.',
              'ऑफ़लाइन होने के कारण लाइव मैप उपलब्ध नहीं है। नीचे दी गई सूची पुरानी हो सकती है; आपात स्थिति में 112 पर कॉल करें।',
            )}
          </p>
        </div>
      )}

      {/* Cached Directory Fallback / Reference */}
      <section className="bg-surface border border-[#E6DFEE] rounded-[20px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-sm font-bold text-[#25213F] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#7765E8]" />
            <span>{t('Offline Reference Directory (Cached)', 'ऑफ़लाइन संदर्भ सूची (कैश)')}</span>
          </h2>
          <span className="text-[11px] text-[#7E7899]">
            {t('Verify availability when offline', 'ऑफ़लाइन स्थिति में पुष्टि करें')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {filteredCached.map((f) => (
            <div key={f.id} className="p-3.5 rounded-[14px] bg-[#FFF4E9] border border-[#E8DDD4] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#EAE4FF] text-[#25213F]">
                  {f.type}
                </span>
                <MapPin className="w-3.5 h-3.5 text-[#FF796D]" />
              </div>
              <p className="text-xs font-bold text-[#25213F] pt-1">{f.name}</p>
              {f.address && <p className="text-[11px] text-[#524D6E]">{f.address}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
