import { motion } from 'motion/react'
import { User, Image as ImageIcon, Cpu, ShieldCheck, Stethoscope, Activity } from 'lucide-react'

export type StoryStageIndex = 1 | 2 | 3 | 4 | 5 | 6

export const STORY_STAGES = [
  {
    id: 1 as StoryStageIndex,
    title: 'The Human',
    subtitle: 'Respiratory concern',
    icon: User,
    accent: 'coral',
  },
  {
    id: 2 as StoryStageIndex,
    title: 'The Image',
    subtitle: 'Chest X-ray enters',
    icon: ImageIcon,
    accent: 'blue',
  },
  {
    id: 3 as StoryStageIndex,
    title: 'The Intelligence',
    subtitle: 'AI-assisted analysis',
    icon: Cpu,
    accent: 'violet',
  },
  {
    id: 4 as StoryStageIndex,
    title: 'The Validation',
    subtitle: 'Quality & OOD check',
    icon: ShieldCheck,
    accent: 'violet',
  },
  {
    id: 5 as StoryStageIndex,
    title: 'Clinician Decision',
    subtitle: 'Human review',
    icon: Stethoscope,
    accent: 'blue',
  },
  {
    id: 6 as StoryStageIndex,
    title: 'The Journey',
    subtitle: 'Connected updates',
    icon: Activity,
    accent: 'coral',
  },
]

interface JourneyStoryBarProps {
  activeStage?: StoryStageIndex
  compact?: boolean
}

export function JourneyStoryBar({ activeStage = 1, compact = false }: JourneyStoryBarProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-[20px] border border-[#E6DFEE] bg-surface shadow-card ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      {/* Top Narrative Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF806E]" aria-hidden="true" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#292344]">
            From a Breath to a Better-Informed Decision
          </span>
        </div>
        <span className="font-mono text-[11px] text-[#8065E8] font-semibold">
          Stage {activeStage} of 6
        </span>
      </div>

      {/* Animated Flowing Connection Line + Moving Light Particle */}
      <div className="relative">
        <div className="hidden md:block absolute top-6 left-8 right-8 h-0.5 bg-[#EAE4FF] rounded-full overflow-hidden" aria-hidden="true">
          <motion.div
            className="h-full w-24 bg-gradient-to-r from-[#FF806E] via-[#8065E8] to-[#91C8F5] rounded-full"
            animate={{ x: ['-20%', '480%'] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 relative z-10">
          {STORY_STAGES.map((stage) => {
            const Icon = stage.icon
            const isActive = stage.id === activeStage
            const isDone = stage.id < activeStage

            const badgeStyle = isActive
              ? stage.accent === 'coral'
                ? 'bg-[#FF806E] text-[#292344] ring-4 ring-[#FFE1D4]'
                : stage.accent === 'blue'
                  ? 'bg-[#91C8F5] text-[#292344] ring-4 ring-[#E3F2FF]'
                  : 'bg-[#8065E8] text-white ring-4 ring-[#EAE4FF]'
              : isDone
                ? 'bg-[#292344] text-white'
                : 'bg-[#FFF9F3] text-[#7E7B94] border border-[#E6DFEE]'

            return (
              <div key={stage.id} className="flex flex-col items-center text-center gap-1.5">
                <motion.div
                  whileHover={{ y: -2 }}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${badgeStyle}`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </motion.div>
                <p className={`text-xs font-bold leading-tight ${isActive ? 'text-[#292344]' : 'text-[#55536B]'}`}>
                  {stage.title}
                </p>
                {!compact && (
                  <p className="text-[11px] text-[#7E7B94] leading-tight">{stage.subtitle}</p>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
