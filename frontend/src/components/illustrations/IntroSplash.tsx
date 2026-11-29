import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { RespondaLogo } from '@/components/brand/RespondaLogo'

interface IntroSplashProps {
  onComplete: () => void
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false)
      window.setTimeout(onComplete, 300)
    }, 1450)
    return () => window.clearTimeout(timer)
  }, [onComplete])

  const handleSkip = () => {
    setVisible(false)
    onComplete()
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.28, ease: 'easeOut' } }}
          className="fixed inset-0 z-50 bg-[#FFF9F3] flex flex-col items-center justify-center px-6"
          role="dialog"
          aria-label="RESPONDA Introduction"
        >
          <motion.svg
            viewBox="0 0 600 140"
            fill="none"
            className="w-full max-w-md mb-4"
            aria-hidden="true"
          >
            <motion.path
              d="M20 85C120 35 210 120 300 68C390 16 480 105 580 55"
              stroke="#8065E8"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="700"
              initial={{ strokeDashoffset: 700, opacity: 0.3 }}
              animate={{ strokeDashoffset: 0, opacity: 1 }}
              transition={{ duration: 0.95, ease: 'easeInOut' }}
            />
            <motion.path
              d="M40 96C140 52 225 128 300 78C375 28 465 112 560 66"
              stroke="#FF806E"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeDasharray="700"
              initial={{ strokeDashoffset: 700, opacity: 0 }}
              animate={{ strokeDashoffset: 0, opacity: 0.9 }}
              transition={{ duration: 1.05, delay: 0.12, ease: 'easeInOut' }}
            />
          </motion.svg>

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.18 }}
            className="flex flex-col items-center text-center gap-3"
          >
            <RespondaLogo size="lg" />
            <p className="text-xs font-medium text-[#55536B] tracking-wide">
              From a breath to a better-informed decision.
            </p>
          </motion.div>

          <button
            type="button"
            onClick={handleSkip}
            className="mt-8 px-4 py-2 rounded-full text-xs font-semibold text-[#292344] bg-[#EAE4FF] hover:bg-[#8065E8] hover:text-white transition-colors"
          >
            Skip intro
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
