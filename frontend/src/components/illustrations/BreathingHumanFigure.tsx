import { motion } from 'motion/react'

export type BreathPhase = 'Ready' | 'Inhale' | 'Pause' | 'Exhale'

interface BreathingHumanFigureProps {
  phase: BreathPhase
  isRunning: boolean
  textOnly: boolean
}

export function BreathingHumanFigure({ phase, isRunning, textOnly }: BreathingHumanFigureProps) {
  const isInhale = phase === 'Inhale'
  const isPause = phase === 'Pause'

  const lungScale = !isRunning ? [1, 1.045, 1] : isInhale || isPause ? 1.15 : 0.92
  const chestScale = !isRunning ? [1, 1.015, 1] : isInhale || isPause ? 1.035 : 0.985
  const ringScale = !isRunning ? [0.97, 1.05, 0.97] : isInhale || isPause ? 1.22 : 0.9
  const dur = !isRunning ? 5.2 : isInhale ? 3.8 : isPause ? 1.6 : 3.8

  if (textOnly) {
    return (
      <div className="p-8 rounded-[22px] bg-[#25213F] text-white text-center space-y-2 border border-[#7765E8]/40">
        <p className="font-mono text-xs uppercase tracking-wider text-[#A8D8F0]">Text-Only Mode</p>
        <p className="font-heading text-2xl font-extrabold">
          {phase === 'Ready'
            ? 'Press Start when ready'
            : phase === 'Inhale'
              ? 'Breathe in gently...'
              : phase === 'Pause'
                ? 'Rest gently...'
                : 'Breathe out softly...'}
        </p>
        <p className="text-xs text-[#EAE6FD]/80">
          Follow at your own natural pace. Stop anytime if you feel uncomfortable.
        </p>
      </div>
    )
  }

  return (
    <div className="relative flex flex-col items-center justify-center py-6 px-4 rounded-[24px] bg-gradient-to-b from-[#25213F] via-[#2F2856] to-[#1D1936] border border-[#7765E8]/45 overflow-hidden">
      {/* Dual Layered Breathing Aura Glow */}
      <motion.div
        animate={{
          scale: ringScale,
          opacity: isRunning ? (isInhale || isPause ? 0.65 : 0.28) : [0.22, 0.38, 0.22],
        }}
        transition={{
          duration: dur,
          repeat: isRunning ? 0 : Infinity,
          ease: 'easeInOut',
        }}
        className="absolute w-64 h-64 rounded-full bg-gradient-to-tr from-[#7765E8]/45 via-[#A8D8F0]/35 to-[#FF796D]/35 blur-2xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Live Phase Status Pill */}
      <div className="relative z-10 mb-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-[#EAE6FD]">
        <motion.span
          animate={{ scale: [1, 1.4, 1], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: isInhale ? '#A8D8F0' : isPause ? '#7765E8' : '#FF796D' }}
        />
        <span>{isRunning ? `${phase} Gently` : 'Calm Breathing Preview'}</span>
      </div>

      <svg
        viewBox="0 0 280 260"
        fill="none"
        className="relative z-10 w-64 h-60"
        role="img"
        aria-label={`Guided breathing human silhouette: ${phase}`}
      >
        <defs>
          <linearGradient id="mindChestGlow" x1="95" y1="95" x2="185" y2="185" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A8D8F0" />
            <stop offset="50%" stopColor="#7765E8" />
            <stop offset="100%" stopColor="#FF796D" />
          </linearGradient>
          <filter id="lungHalo" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Slowly Rotating Outer Orbit Ring */}
        <motion.circle
          cx="140"
          cy="132"
          r="114"
          stroke="#A8D8F0"
          strokeOpacity="0.24"
          strokeWidth="1.6"
          strokeDasharray="6 7"
          animate={{ rotate: 360 }}
          transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '140px 132px' }}
        />

        {/* Expanding & Contracting Inner Breath Ring */}
        <motion.circle
          cx="140"
          cy="132"
          r="94"
          stroke="#FF796D"
          strokeOpacity="0.28"
          strokeWidth="1.5"
          animate={{ scale: ringScale }}
          transition={{ duration: dur, repeat: isRunning ? 0 : Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '140px 132px' }}
        />

        {/* Ambient Horizontal Breath Wave Ribbon */}
        <motion.path
          d="M16 146C58 124 98 168 140 144C182 120 222 164 264 140"
          stroke="#A8D8F0"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="9 7"
          animate={{ strokeDashoffset: [0, -32] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
        />

        {/* Stylized Human Upper-Body Silhouette (Gently expands with breath) */}
        <motion.g
          animate={{ scale: chestScale }}
          transition={{ duration: dur, repeat: isRunning ? 0 : Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '140px 175px' }}
        >
          <circle cx="140" cy="56" r="21" fill="#EAE6FD" fillOpacity="0.16" stroke="#EAE6FD" strokeOpacity="0.6" strokeWidth="2" />
          <path
            d="M80 218C80 160 100 108 140 108C180 108 200 160 200 218"
            fill="#EAE6FD"
            fillOpacity="0.1"
            stroke="#EAE6FD"
            strokeOpacity="0.5"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </motion.g>

        {/* Glowing Lungs & Luminous Bronchial Tree Inside Chest */}
        <motion.g
          filter="url(#lungHalo)"
          animate={{ scale: lungScale }}
          transition={{ duration: dur, repeat: isRunning ? 0 : Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '140px 150px' }}
        >
          <path d="M140 108V134" stroke="#FFE5DA" strokeWidth="3.4" strokeLinecap="round" />
          <path
            d="M136 132C124 125 106 132 104 156C102 178 115 186 131 180C136 178 138 166 138 152V136"
            fill="url(#mindChestGlow)"
            fillOpacity="0.78"
            stroke="#FFFFFF"
            strokeOpacity="0.8"
            strokeWidth="1.6"
          />
          <path
            d="M144 132C156 125 174 132 176 156C178 178 165 186 149 180C144 178 142 166 142 152V136"
            fill="url(#mindChestGlow)"
            fillOpacity="0.78"
            stroke="#FFFFFF"
            strokeOpacity="0.8"
            strokeWidth="1.6"
          />
          {/* Inner Bronchial Branches */}
          <path d="M140 134C130 142 120 154 114 168" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M140 134C150 142 160 154 166 168" stroke="#FFFFFF" strokeOpacity="0.75" strokeWidth="1.6" strokeLinecap="round" />
        </motion.g>

        {/* Flowing Airflow Particles (Active both in preview and during session) */}
        <motion.circle
          cx="140"
          cy="94"
          r="3.5"
          fill="#FF796D"
          animate={{
            cy: isRunning ? (isInhale ? [78, 138] : [138, 78]) : [82, 132, 82],
            opacity: [0.25, 1, 0.25],
          }}
          transition={{ duration: dur, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.circle
          cx="126"
          cy="104"
          r="2.6"
          fill="#A8D8F0"
          animate={{
            cy: isRunning ? (isInhale ? [88, 148] : [148, 88]) : [92, 144, 92],
            opacity: [0.2, 0.95, 0.2],
          }}
          transition={{ duration: dur, delay: 0.45, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.circle
          cx="154"
          cy="104"
          r="2.6"
          fill="#EAE6FD"
          animate={{
            cy: isRunning ? (isInhale ? [88, 148] : [148, 88]) : [92, 144, 92],
            opacity: [0.2, 0.95, 0.2],
          }}
          transition={{ duration: dur, delay: 0.9, repeat: Infinity, ease: 'easeInOut' }}
        />
      </svg>
    </div>
  )
}
