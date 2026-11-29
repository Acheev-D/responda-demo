import { useState } from 'react'
import { motion } from 'motion/react'
import {
  User,
  AlertTriangle,
  Upload,
  ShieldCheck,
  Cpu,
  Stethoscope,
  Activity,
  ArrowRight,
  GitBranch,
} from 'lucide-react'

interface FlowNode {
  id: string
  title: string
  role: string
  branch: string
  detail: string
  icon: typeof User
  color: string
  bg: string
}

const FLOW_NODES: FlowNode[] = [
  {
    id: 'intake',
    title: '1. Symptom Check-In',
    role: 'Patient',
    branch: 'Red Flag → Instant 112 Emergency',
    detail: 'Emergency warning signs bypass servers and AI completely, opening offline India 112 + live hospital map.',
    icon: User,
    color: '#FF796D',
    bg: 'bg-[#FFE5DA]/75 border-[#FF796D]/45',
  },
  {
    id: 'upload',
    title: '2. Private X-Ray Upload',
    role: 'Sanitized Storage',
    branch: 'JPEG/PNG ≤ 10 MB · EXIF Stripped',
    detail: 'Magic-byte verification and Pillow decoding strip metadata and store images under private UUIDs.',
    icon: Upload,
    color: '#A8D8F0',
    bg: 'bg-[#E6F4FC]/80 border-[#A8D8F0]',
  },
  {
    id: 'gate',
    title: '3. Quality & OOD Gate',
    role: 'Fail-Closed Filter',
    branch: 'Uncertain/OOD → Manual Review (409)',
    detail: '8 technical checks + ResNetAE autoencoder block non-X-rays and route unavailable checks to manual review.',
    icon: ShieldCheck,
    color: '#7765E8',
    bg: 'bg-[#EAE6FD]/80 border-[#7765E8]/40',
  },
  {
    id: 'ai',
    title: '4. DenseNet-121 Telemetry',
    role: 'CPU Inference',
    branch: 'Clinician-Only (Zero Patient Scores)',
    detail: 'Runs in eval() / no_grad() only on ACCEPTED adult images; outputs 18 research-oriented indicators.',
    icon: Cpu,
    color: '#7765E8',
    bg: 'bg-[#EAE6FD]/80 border-[#7765E8]/40',
  },
  {
    id: 'clinician',
    title: '5. Clinician Decision',
    role: 'Human-in-the-Loop',
    branch: 'Rule-Sorted Queue · Audited Override',
    detail: 'Doctors claim assigned cases, inspect the original X-ray, and record notes or justified priority overrides.',
    icon: Stethoscope,
    color: '#25213F',
    bg: 'bg-[#25213F] text-white border-[#25213F]',
  },
  {
    id: 'journey',
    title: '6. Connected Journey',
    role: 'Patient Continuity',
    branch: 'Referrals + Private MindSpace',
    detail: 'Patients track plain-language status updates, specialist referrals, and private MindSpace wellbeing tools.',
    icon: Activity,
    color: '#FF796D',
    bg: 'bg-gradient-to-r from-[#FFE5DA]/70 to-[#E6F4FC]/70 border-[#E8DDD4]',
  },
]

export function SystemFlowDiagram() {
  const [selectedId, setSelectedId] = useState<string>('intake')
  const selected = FLOW_NODES.find((n) => n.id === selectedId) || FLOW_NODES[0]

  return (
    <div className="rounded-[26px] bg-surface border border-[#E8DDD4] shadow-card p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7765E8]">
            <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
            Interactive Architecture Flow Diagram
          </span>
          <h3 className="font-heading text-md sm:text-lg font-bold text-[#25213F] mt-1">
            How data, safety gates, and human decisions connect
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emergency/10 border border-emergency/25 text-[11px] font-semibold text-emergency w-fit">
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          Emergency Bypass Always Active
        </span>
      </div>

      {/* Animated Flowing Data Line */}
      <div className="relative hidden lg:block h-2 rounded-full bg-[#EAE6FD] overflow-hidden" aria-hidden="true">
        <motion.div
          className="h-full w-40 rounded-full bg-gradient-to-r from-[#FF796D] via-[#7765E8] to-[#A8D8F0]"
          animate={{ x: ['-20%', '560%'] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      {/* 6 Connected Flow Nodes */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        {FLOW_NODES.map((node, idx) => {
          const Icon = node.icon
          const isSelected = node.id === selectedId
          const isDark = node.bg.includes('bg-[#25213F]')
          return (
            <div key={node.id} className="relative flex items-stretch">
              <motion.button
                type="button"
                whileHover={{ y: -3 }}
                onClick={() => setSelectedId(node.id)}
                className={`w-full text-left p-4 rounded-[18px] border transition-all flex flex-col justify-between gap-3 ${node.bg} ${
                  isSelected ? 'ring-2 ring-[#7765E8] shadow-card-hover' : 'opacity-90 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      isDark ? 'bg-white/15 text-[#FF796D]' : 'bg-white text-[#25213F] shadow-sm'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  {idx < FLOW_NODES.length - 1 && (
                    <ArrowRight
                      className={`w-3.5 h-3.5 hidden lg:block ${isDark ? 'text-[#A8D8F0]' : 'text-[#7E7899]'}`}
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div>
                  <p className={`text-xs font-bold leading-snug ${isDark ? 'text-white' : 'text-[#25213F]'}`}>
                    {node.title}
                  </p>
                  <p className={`text-[10px] font-medium mt-1 ${isDark ? 'text-[#A8D8F0]' : 'text-[#524D6E]'}`}>
                    {node.role}
                  </p>
                </div>
              </motion.button>
            </div>
          )
        })}
      </div>

      {/* Selected Node Explanation Bar */}
      <div className="p-4 sm:p-5 rounded-[18px] bg-[#FFF4E9] border border-[#E8DDD4] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-heading text-sm font-bold text-[#25213F]">{selected.title}</span>
            <span className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EAE6FD] text-[#7765E8]">
              {selected.branch}
            </span>
          </div>
          <p className="text-xs text-[#524D6E] leading-relaxed">{selected.detail}</p>
        </div>
      </div>
    </div>
  )
}
