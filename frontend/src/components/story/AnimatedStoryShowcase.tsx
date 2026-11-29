import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { User, Image as ImageIcon, ScanLine, Cpu, ShieldCheck, Stethoscope, Activity } from 'lucide-react'

const SCENES = [
  {
    id: 1,
    label: 'Scene 1 · Human',
    title: 'A person experiences a respiratory concern',
    detail: 'Emergency red flags are screened immediately on the client before any upload or login.',
    icon: User,
    color: '#FF806E',
    bg: 'from-[#FFE1D4] to-[#FFF9F3]',
  },
  {
    id: 2,
    label: 'Scene 2 · Image',
    title: 'A chest X-ray enters the private environment',
    detail: 'Magic bytes, Pillow decoding, and EXIF stripping sanitize the image into private UUID storage.',
    icon: ImageIcon,
    color: '#91C8F5',
    bg: 'from-[#E3F2FF] to-[#FFF9F3]',
  },
  {
    id: 3,
    label: 'Scene 3 · Scan',
    title: 'Technical scanning inspects image integrity',
    detail: 'Resolution, contrast, saturation, blur variance, and near-white document ratios are evaluated.',
    icon: ScanLine,
    color: '#8065E8',
    bg: 'from-[#EAE4FF] to-[#FFF9F3]',
  },
  {
    id: 4,
    label: 'Scene 4 · Intelligence',
    title: 'AI processing nodes generate research indicators',
    detail: 'DenseNet-121 runs in CPU eval mode with zero gradients—strictly for clinician decision support.',
    icon: Cpu,
    color: '#8065E8',
    bg: 'from-[#EAE4FF] to-[#E3F2FF]',
  },
  {
    id: 5,
    label: 'Scene 5 · Validation',
    title: 'Fail-closed OOD & uncertainty checkpoint',
    detail: 'ResNetAE verifies radiograph structure; unavailable checks or pediatric cases route to manual review.',
    icon: ShieldCheck,
    color: '#8065E8',
    bg: 'from-[#EAE4FF] to-[#FFE1D4]/50',
  },
  {
    id: 6,
    label: 'Scene 6 · Clinician',
    title: 'An authorized clinician reviews the evidence',
    detail: 'Clinicians claim assigned cases, inspect the original X-ray, and record audited priority decisions.',
    icon: Stethoscope,
    color: '#91C8F5',
    bg: 'from-[#E3F2FF] to-[#EAE4FF]/50',
  },
  {
    id: 7,
    label: 'Scene 7 · Journey',
    title: 'The update connects to the patient timeline',
    detail: 'Referrals, appointments, and private MindSpace check-ins stay unified in plain language.',
    icon: Activity,
    color: '#FF806E',
    bg: 'from-[#FFE1D4] to-[#E3F2FF]/60',
  },
]

export function AnimatedStoryShowcase() {
  const [active, setActive] = useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % SCENES.length)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [])

  const scene = SCENES[active]
  const Icon = scene.icon

  return (
    <div className="rounded-[24px] border border-[#E6DFEE] bg-surface shadow-card p-6 sm:p-8">
      <div className="flex flex-wrap gap-2 mb-6">
        {SCENES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActive(idx)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all ${
              idx === active
                ? 'bg-[#292344] text-white shadow-sm'
                : 'bg-[#FFF9F3] text-[#55536B] border border-[#E6DFEE] hover:border-[#8065E8]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={scene.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className={`rounded-[20px] bg-gradient-to-br ${scene.bg} border border-[#E6DFEE] p-6 sm:p-8 flex flex-col md:flex-row items-center gap-6`}
        >
          <div
            className="w-16 h-16 rounded-2xl bg-[#292344] flex items-center justify-center shrink-0 shadow-card"
          >
            <Icon className="w-8 h-8" style={{ color: scene.color }} aria-hidden="true" />
          </div>
          <div className="space-y-1.5 text-center md:text-left">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#8065E8]">
              {scene.label}
            </span>
            <h3 className="font-heading text-md sm:text-lg font-bold text-[#292344]">
              {scene.title}
            </h3>
            <p className="text-xs text-[#55536B] leading-relaxed max-w-2xl">
              {scene.detail}
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
