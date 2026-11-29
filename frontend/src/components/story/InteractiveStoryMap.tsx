import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { User, Upload, ScanSearch, Cpu, ShieldCheck, Stethoscope, Activity, ArrowRight } from 'lucide-react'

const STORY_MAP_NODES = [
  {
    id: 'human',
    step: '01',
    title: 'Human concern',
    emphasis: 'Coral & Peach',
    pillBg: 'bg-[#FFE5DA] text-[#25213F] border-[#FF796D]/40',
    iconBg: 'bg-[#FF796D] text-[#25213F]',
    icon: User,
    summary: 'Emergency red-flag screening runs instantly on the client before any upload or login.',
    capability: 'Deterministic 6-question emergency check routes acute symptoms immediately to India 112 without network dependency.',
  },
  {
    id: 'upload',
    step: '02',
    title: 'Image upload',
    emphasis: 'Air Blue',
    pillBg: 'bg-[#E6F4FC] text-[#25213F] border-[#A8D8F0]',
    iconBg: 'bg-[#A8D8F0] text-[#25213F]',
    icon: Upload,
    summary: 'A digital chest X-ray enters private UUID storage with EXIF metadata stripped.',
    capability: 'Pillow decoding and magic-byte inspection verify JPEG/PNG integrity up to 10 MB; never served statically.',
  },
  {
    id: 'validation',
    step: '03',
    title: 'Image validation',
    emphasis: 'Blue & Violet',
    pillBg: 'bg-[#E6F4FC] text-[#25213F] border-[#7765E8]/35',
    iconBg: 'bg-[#7765E8] text-white',
    icon: ScanSearch,
    summary: 'Technical engineering heuristics check resolution, saturation, contrast, brightness, and blur.',
    capability: 'Near-white document filtering (>55%) and sharp-text Laplacian thresholds reject non-radiograph screenshots.',
  },
  {
    id: 'ai',
    step: '04',
    title: 'AI-assisted processing',
    emphasis: 'Iris Violet',
    pillBg: 'bg-[#EAE6FD] text-[#25213F] border-[#7765E8]/40',
    iconBg: 'bg-[#7765E8] text-white',
    icon: Cpu,
    summary: 'TorchXRayVision DenseNet-121 runs in CPU eval mode only on ACCEPTED images.',
    capability: 'Outputs 18 research-oriented pathology indicators read dynamically at runtime. Never presented as a diagnosis.',
  },
  {
    id: 'quality',
    step: '05',
    title: 'Quality & OOD checks',
    emphasis: 'Blue & Violet',
    pillBg: 'bg-[#EAE6FD] text-[#25213F] border-[#A8D8F0]',
    iconBg: 'bg-[#25213F] text-[#A8D8F0]',
    icon: ShieldCheck,
    summary: 'ResNetAE 101-elastic checks reconstruction MSE and never fails open.',
    capability: 'If the OOD detector is unavailable or errors, the image is routed to MANUAL_REVIEW rather than auto-accepted.',
  },
  {
    id: 'clinician',
    step: '06',
    title: 'Clinician review',
    emphasis: 'Ink Plum',
    pillBg: 'bg-[#25213F] text-white border-[#25213F]',
    iconBg: 'bg-[#25213F] text-white',
    icon: Stethoscope,
    summary: 'Authorized clinicians claim assigned cases, inspect the X-ray, and record decisions.',
    capability: 'Rule-based priority tiers can never be lowered by AI scores; overrides require a written audit reason.',
  },
  {
    id: 'journey',
    step: '07',
    title: 'Case journey',
    emphasis: 'Harmonious Flow',
    pillBg: 'bg-[#FFE5DA] text-[#25213F] border-[#FF796D]/40',
    iconBg: 'bg-[#FF796D] text-[#25213F]',
    icon: Activity,
    summary: 'Patients follow recorded milestones, referrals, and private MindSpace check-ins.',
    capability: 'Strict Pydantic schema isolation ensures patients see clear updates with zero raw AI scores.',
  },
]

export function InteractiveStoryMap() {
  const [selectedIdx, setSelectedIdx] = useState(0)
  const active = STORY_MAP_NODES[selectedIdx]
  const ActiveIcon = active.icon

  return (
    <div className="space-y-6">
      {/* Interactive Stage Nodes */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
        {STORY_MAP_NODES.map((node, idx) => {
          const Icon = node.icon
          const isSelected = idx === selectedIdx
          return (
            <div key={node.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full text-xs font-semibold border transition-all ${
                  isSelected
                    ? 'bg-[#25213F] text-white border-[#25213F] shadow-card scale-[1.02]'
                    : 'bg-surface text-[#524D6E] border-[#E8DDD4] hover:border-[#7765E8] hover:text-[#25213F]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{node.title}</span>
              </button>
              {idx < STORY_MAP_NODES.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-[#7E7899] hidden sm:inline" aria-hidden="true" />
              )}
            </div>
          )
        })}
      </div>

      {/* Expanded Illustrated Stage Detail */}
      <AnimatePresence mode="wait">
        <motion.div
          key={active.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="rounded-[24px] bg-surface border border-[#E8DDD4] shadow-card p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center"
        >
          <div className="md:col-span-4 flex flex-col items-center justify-center p-4 rounded-[20px] bg-[#FFF4E9] border border-[#E8DDD4] relative overflow-hidden min-h-[210px]">
            {(active.id === 'upload' || active.id === 'validation' || active.id === 'quality') ? (
              <div className="relative w-full h-40 rounded-[14px] overflow-hidden mb-3 border border-[#E8DDD4]">
                <img
                  src="/images/xray-scan-scene.jpg"
                  alt="Chest radiograph validation and optical scanning light beam"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                <motion.div
                  className="absolute inset-x-0 h-1 bg-gradient-to-r from-[#A8D8F0] via-[#7765E8] to-[#FF796D] shadow-[0_0_12px_rgba(119,101,232,0.8)]"
                  animate={{ top: ['10%', '88%', '10%'] }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                />
              </div>
            ) : (
              <>
                <span className="font-mono text-2xl font-extrabold text-[#25213F]/10 absolute top-2 right-4 select-none">
                  {active.step}
                </span>
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-card mb-3 ${active.iconBg}`}>
                  <ActiveIcon className="w-8 h-8" aria-hidden="true" />
                </div>
              </>
            )}
            <span className={`px-3 py-1 rounded-full text-[11px] font-bold border ${active.pillBg}`}>
              {active.emphasis}
            </span>
          </div>

          <div className="md:col-span-8 space-y-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#7765E8]">Stage {active.step} of 07</span>
            </div>
            <h3 className="font-heading text-lg sm:text-xl font-bold text-[#25213F]">
              {active.title}
            </h3>
            <p className="text-sm text-[#25213F] font-medium leading-relaxed">
              {active.summary}
            </p>
            <p className="text-xs text-[#524D6E] leading-relaxed bg-[#FFF4E9] p-4 rounded-[14px] border border-[#E8DDD4]">
              {active.capability}
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
