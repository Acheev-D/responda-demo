import React, { useState } from 'react'
import { motion } from 'motion/react'
import { Activity, Cpu, Shield, Sparkles } from 'lucide-react'

const PATHWAY_HOTSPOTS = [
  {
    id: 'human',
    label: 'Human Breath',
    detail: 'Calm respiratory rhythm & symptom intake before any upload.',
    color: '#FF796D',
  },
  {
    id: 'gate',
    label: '8-Point Gate',
    detail: 'Fail-closed technical image & ResNetAE OOD check.',
    color: '#A8D8F0',
  },
  {
    id: 'ai',
    label: 'DenseNet-121',
    detail: 'Research-oriented clinician telemetry — never a diagnosis.',
    color: '#7765E8',
  },
]

export function HeroLungsIllustration() {
  const [parallax, setParallax] = useState({ x: 0, y: 0 })
  const [activeHotspot, setActiveHotspot] = useState(PATHWAY_HOTSPOTS[0])

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setParallax({ x: nx * 14, y: ny * 14 })
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      className="relative w-full max-w-[540px] mx-auto select-none"
    >
      <div
        className="absolute -inset-6 rounded-[40px] bg-gradient-to-br from-[#EAE6FD] via-[#FFE5DA]/75 to-[#E6F4FC] blur-2xl opacity-90 pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative rounded-[30px] bg-[#25213F] p-5 sm:p-7 shadow-card-hover border border-[#7765E8]/40 overflow-hidden">
        {/* Interactive Hotspot Selector Pills */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap gap-1.5">
            {PATHWAY_HOTSPOTS.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setActiveHotspot(h)}
                onMouseEnter={() => setActiveHotspot(h)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all border ${
                  activeHotspot.id === h.id
                    ? 'bg-white text-[#25213F] border-white shadow-sm'
                    : 'bg-white/10 text-[#EAE6FD] border-white/15 hover:bg-white/20'
                }`}
              >
                {h.label}
              </button>
            ))}
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FF796D]/20 border border-[#FF796D]/40 text-[11px] font-medium text-[#FFE5DA]">
            <Activity className="w-3 h-3 text-[#FF796D]" aria-hidden="true" />
            Interactive
          </span>
        </div>

        {/* Parallax + Breathing 3D AI Lungs Artwork + Animated SVG Airflow Overlay */}
        <motion.div
          animate={{ x: parallax.x, y: parallax.y }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          className="relative z-10 rounded-[22px] overflow-hidden bg-[#25213F] border border-white/10"
        >
          <motion.div
            animate={{ scale: [1, 1.032, 1] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
            className="relative"
          >
            <img
              src="/images/hero-lungs-3d.jpg"
              alt="3D translucent crystalline respiratory lungs with luminous violet, coral, and air blue pathways"
              className="w-full h-[290px] sm:h-[320px] object-cover object-center"
            />
            {/* Animated Airflow Ribbon & Floating Particles Overlay */}
            <svg
              viewBox="0 0 420 260"
              fill="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <motion.path
                d="M16 146C90 116 154 176 210 140C266 104 330 166 404 132"
                stroke="#FF796D"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="10 7"
                animate={{ strokeDashoffset: [0, -34] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
              />
              <motion.circle
                cx="95"
                cy="78"
                r="4"
                fill="#A8D8F0"
                animate={{ y: [0, -10, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.circle
                cx="326"
                cy="74"
                r="4"
                fill="#FF796D"
                animate={{ y: [0, -12, 0], opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 4.0, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
              />
            </svg>
          </motion.div>
        </motion.div>

        {/* Active Hotspot Insight Bar */}
        <div className="relative z-20 mt-3 p-3.5 rounded-[16px] bg-white/10 backdrop-blur-md border border-white/15 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: activeHotspot.color }}>
              {activeHotspot.label}
            </p>
            <p className="text-xs text-[#EAE6FD]">{activeHotspot.detail}</p>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#A8D8F0] font-mono shrink-0">
            <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Decision Support</span>
          </div>
        </div>

        <div className="relative z-20 mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-3 text-[11px] text-[#EAE6FD]/80">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#FF796D]" aria-hidden="true" />
            <span>From a Breath to a Better-Informed Decision</span>
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[#A8D8F0]">
            <Shield className="w-3 h-3" aria-hidden="true" />
            Clinician-Led
          </span>
        </div>
      </div>
    </div>
  )
}
