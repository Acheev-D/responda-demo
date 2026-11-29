import React, { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, Navigation, Search, AlertCircle, Building2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface HospitalResult {
  id: string
  name: string
  lat: number
  lon: number
  distanceKm: number
  address?: string
  phone?: string
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function EmergencyMap() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const markersLayerRef = useRef<L.LayerGroup | null>(null)

  const [coords, setCoords] = useState<{ lat: number; lon: number; label: string } | null>(null)
  const [hospitals, setHospitals] = useState<HospitalResult[]>([])
  const [selectedHospital, setSelectedHospital] = useState<HospitalResult | null>(null)
  const [manualQuery, setManualQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)

  // Initialize Leaflet map when coords are available
  useEffect(() => {
    if (!coords || !mapContainerRef.current) return

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current).setView([coords.lat, coords.lon], 13)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map)
      markersLayerRef.current = L.layerGroup().addTo(map)
      mapInstanceRef.current = map
    } else {
      mapInstanceRef.current.setView([coords.lat, coords.lon], 13)
    }

    const layer = markersLayerRef.current
    if (layer) {
      layer.clearLayers()

      // Current location marker (circleMarker avoids default icon asset path issues in bundlers)
      L.circleMarker([coords.lat, coords.lon], {
        radius: 9,
        fillColor: '#7765E8',
        color: '#25213F',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      })
        .bindPopup(`<strong>${coords.label}</strong>`)
        .addTo(layer)

      // Hospital markers
      hospitals.forEach((h) => {
        const marker = L.circleMarker([h.lat, h.lon], {
          radius: 8,
          fillColor: '#D92D20',
          color: '#FFFFFF',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.92,
        })
          .bindPopup(`<strong>${h.name}</strong><br/>${h.distanceKm.toFixed(1)} km away`)
          .on('click', () => setSelectedHospital(h))
        marker.addTo(layer)
      })
    }
  }, [coords, hospitals])

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [])

  const fetchNearbyHospitals = async (lat: number, lon: number, label: string) => {
    setLoading(true)
    setErrorMsg(null)
    setStatusMsg('Searching OpenStreetMap for nearby hospitals...')
    setCoords({ lat, lon, label })

    try {
      const query = `[out:json][timeout:12];(node["amenity"="hospital"](around:8000,${lat},${lon});way["amenity"="hospital"](around:8000,${lat},${lon}););out center 20;`
      const resp = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
      })
      if (!resp.ok) {
        throw new Error(`Map data provider returned HTTP ${resp.status}`)
      }
      const data = await resp.json()
      const elements = Array.isArray(data.elements) ? data.elements : []
      const parsed: HospitalResult[] = elements
        .map((el: any) => {
          const hLat = el.lat ?? el.center?.lat
          const hLon = el.lon ?? el.center?.lon
          const name = el.tags?.name
          if (!hLat || !hLon || !name) return null
          const addrParts = [el.tags?.['addr:street'], el.tags?.['addr:city']].filter(Boolean)
          return {
            id: String(el.id),
            name: String(name),
            lat: Number(hLat),
            lon: Number(hLon),
            distanceKm: haversineKm(lat, lon, Number(hLat), Number(hLon)),
            address: addrParts.length > 0 ? addrParts.join(', ') : undefined,
            phone: el.tags?.phone || el.tags?.['contact:phone'] || undefined,
          }
        })
        .filter((x: HospitalResult | null): x is HospitalResult => x !== null)
        .sort((a: HospitalResult, b: HospitalResult) => a.distanceKm - b.distanceKm)
        .slice(0, 12)

      setHospitals(parsed)
      setSelectedHospital(parsed[0] || null)
      setLastUpdated(new Date().toLocaleTimeString())
      setStatusMsg(
        parsed.length > 0
          ? `Found ${parsed.length} hospital${parsed.length === 1 ? '' : 's'} within 8 km (OpenStreetMap).`
          : 'No named hospitals returned within 8 km on OpenStreetMap. Please call 112 directly.'
      )
    } catch {
      setHospitals([])
      setSelectedHospital(null)
      setErrorMsg(
        'Could not reach the hospital map provider right now. Please call 112 immediately or try manual search.'
      )
      setStatusMsg(null)
    } finally {
      setLoading(false)
    }
  }

  const handleUseBrowserLocation = () => {
    setErrorMsg(null)
    if (!navigator.geolocation) {
      setErrorMsg('Browser geolocation is unavailable on this device. Please use manual search below or call 112.')
      return
    }
    setLoading(true)
    setStatusMsg('Requesting your browser location (used locally only, never stored)...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetchNearbyHospitals(pos.coords.latitude, pos.coords.longitude, 'Your current location')
      },
      (err) => {
        setLoading(false)
        setStatusMsg(null)
        setErrorMsg(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. You can search your city or area manually below, or call 112 immediately.'
            : 'Unable to determine your location. Use manual search below or call 112.'
        )
      },
      { enableHighAccuracy: false, timeout: 10000 }
    )
  }

  const handleManualSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!manualQuery.trim()) return
    setLoading(true)
    setErrorMsg(null)
    setStatusMsg(`Searching "${manualQuery.trim()}"...`)
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(manualQuery.trim())}`
      )
      if (!resp.ok) throw new Error('Geocoding failed')
      const results = await resp.json()
      if (!Array.isArray(results) || results.length === 0) {
        setLoading(false)
        setStatusMsg(null)
        setErrorMsg(`No matching location found for "${manualQuery.trim()}". Try a city or landmark name.`)
        return
      }
      const place = results[0]
      await fetchNearbyHospitals(Number(place.lat), Number(place.lon), place.display_name.split(',')[0])
    } catch {
      setLoading(false)
      setStatusMsg(null)
      setErrorMsg('Manual location search failed because the map service is unreachable. Call 112 for urgent help.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-[16px] bg-[#E6F4FC]/70 border border-[#A8D8F0] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-sm font-bold text-[#25213F] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#7765E8]" aria-hidden="true" />
              Find Nearby Hospitals (OpenStreetMap)
            </h3>
            <p className="text-[11px] text-[#524D6E] mt-0.5">
              Location is used only in your browser to query nearby hospitals and is never stored or shared.
            </p>
          </div>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleUseBrowserLocation}
            disabled={loading}
          >
            {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
            <span>Find Nearby Hospitals</span>
          </Button>
        </div>

        {/* Manual fallback search */}
        <form onSubmit={handleManualSearch} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={manualQuery}
            onChange={(e) => setManualQuery(e.target.value)}
            placeholder="Or enter city / area (e.g. Bhopal, Indiranagar Bengaluru)..."
            aria-label="Manual city or area search"
            className="flex-1 px-3.5 py-2 rounded-[12px] border border-[#E8DDD4] bg-white text-xs text-[#25213F] focus:outline-none focus:ring-2 focus:ring-[#7765E8]"
          />
          <Button type="submit" variant="outline" size="sm" disabled={loading}>
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Search Area</span>
          </Button>
        </form>
      </div>

      {statusMsg && (
        <p className="text-xs font-medium text-[#25213F] bg-[#EAE6FD]/60 px-3.5 py-2 rounded-[10px]">
          {statusMsg}
        </p>
      )}

      {errorMsg && (
        <div role="alert" className="p-3.5 rounded-[12px] bg-emergency/10 border border-emergency/25 text-xs text-emergency flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {coords && (
        <div className="grid lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 rounded-[18px] overflow-hidden border border-[#E8DDD4] bg-white shadow-card">
            <div ref={mapContainerRef} className="w-full h-[300px] sm:h-[340px]" />
            <div className="px-3 py-2 bg-[#FFF4E9] border-t border-[#E8DDD4] flex items-center justify-between text-[11px] text-[#524D6E]">
              <span>Source: OpenStreetMap / Overpass API</span>
              {lastUpdated && <span>Fetched: {lastUpdated}</span>}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {hospitals.map((h) => {
              const isSelected = selectedHospital?.id === h.id
              return (
                <div
                  key={h.id}
                  onClick={() => setSelectedHospital(h)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setSelectedHospital(h)}
                  className={`p-3.5 rounded-[14px] border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#EAE6FD]/70 border-[#7765E8]'
                      : 'bg-surface border-[#E8DDD4] hover:border-[#7765E8]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <Building2 className="w-4 h-4 text-emergency shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-bold text-[#25213F]">{h.name}</p>
                        {h.address && <p className="text-[11px] text-[#524D6E]">{h.address}</p>}
                        {h.phone && <p className="text-[11px] font-mono text-[#25213F] mt-0.5">{h.phone}</p>}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[#7765E8] shrink-0">
                      {h.distanceKm.toFixed(1)} km
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-[#7E7899]">
                      Verify emergency department availability by phone.
                    </span>
                    <a
                      href={`https://www.openstreetmap.org/directions?to=${h.lat},${h.lon}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-[#7765E8] hover:underline shrink-0"
                    >
                      Open Directions →
                    </a>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
