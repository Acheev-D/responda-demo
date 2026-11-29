import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronLeft, ChevronRight, RotateCw, Sparkles, Phone, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'

export interface FlashcardItem {
  id: string
  category: string
  title: string
  frontPrompt: string
  backGuidance: string
  actionTip: string
  tone: 'coral' | 'violet' | 'blue'
}

interface MentalHealthFlashcardsProps {
  moodScore: number
  emotions: string[]
  basedOnLabel: string
}

function buildFlashcards(moodScore: number, emotions: string[]): FlashcardItem[] {
  const lowerEmotions = emotions.map((e) => e.toLowerCase())
  const isAnxiousOrStressed = lowerEmotions.includes('anxious') || lowerEmotions.includes('stressed')
  const isTired = lowerEmotions.includes('tired') || moodScore <= 2

  const cards: FlashcardItem[] = []

  if (moodScore <= 2) {
    cards.push({
      id: 'low-grounding',
      category: 'Gentle Support · Low Energy',
      title: 'The 5-4-3-2-1 Grounding Reset',
      frontPrompt: 'Feeling low or overwhelmed? Tap to flip for a 60-second grounding technique.',
      backGuidance:
        'Gently name 5 things you can see, 4 things you can touch, 3 things you can hear, 2 things you can smell, and 1 thing you appreciate right now.',
      actionTip: 'Go slowly—there is no rush to finish.',
      tone: 'coral',
    })
    cards.push({
      id: 'low-reach-out',
      category: 'Connection & Support',
      title: 'Small Steps & Reaching Out',
      frontPrompt: 'Low-mood days feel heavier alone. Tap to see supportive next steps.',
      backGuidance:
        'Consider texting one trusted friend or family member, drinking a glass of water, or stepping near natural daylight for 5 minutes.',
      actionTip: 'If distress feels overwhelming, India Tele-MANAS (14416) offers 24/7 free mental health support.',
      tone: 'violet',
    })
  } else if (moodScore === 3) {
    cards.push({
      id: 'okay-checkin',
      category: 'Steady · Balanced Check-In',
      title: 'Notice What Helps You Stay Steady',
      frontPrompt: 'An "Okay" day is a great time for a gentle check-in. Tap to flip.',
      backGuidance:
        'Mid-level days often reflect everyday fatigue or unspoken stress. Pausing for 3 minutes of comfortable breathing can keep tension from building up.',
      actionTip: 'Try the 3-minute guided breathing session above.',
      tone: 'blue',
    })
  } else {
    cards.push({
      id: 'good-anchor',
      category: 'Positive Momentum',
      title: 'Anchor What Went Well Today',
      frontPrompt: 'Feeling good or hopeful? Tap to learn how to reinforce positive habits.',
      backGuidance:
        'Write down one small thing that helped your mood today—sleep, movement, fresh air, or a conversation—so you can revisit it on tougher days.',
      actionTip: 'Save a quick note in your Private Mood Check-In.',
      tone: 'violet',
    })
  }

  if (isAnxiousOrStressed) {
    cards.push({
      id: 'anxious-pace',
      category: 'Calming Stress & Worry',
      title: 'Release Shoulder & Jaw Tension',
      frontPrompt: 'Stress often hides in the body. Tap for a quick physical release.',
      backGuidance:
        'Drop your shoulders away from your ears, unclench your jaw, and let your hands rest open on your lap while taking two natural, unforced breaths.',
      actionTip: 'Never force deep breaths if you feel short of breath.',
      tone: 'coral',
    })
  }

  if (isTired) {
    cards.push({
      id: 'tired-rest',
      category: 'Rest & Recovery',
      title: 'Permission to Pace Yourself',
      frontPrompt: 'Fatigue affects both body and mood. Tap to flip for recovery guidance.',
      backGuidance:
        'When respiratory symptoms or poor sleep drain energy, break tasks into single 10-minute blocks and prioritize hydration and quiet rest.',
      actionTip: 'Share tiredness with your clinician if it persists.',
      tone: 'blue',
    })
  }

  // Always include an informative sleep/respiratory wellness card
  cards.push({
    id: 'wellness-info',
    category: 'Wellbeing Education',
    title: 'Mind-Body Connection in Recovery',
    frontPrompt: 'How do stress and breathing affect each other? Tap to flip.',
    backGuidance:
      'Worry can make breathing feel faster or tighter, while gentle relaxation helps calm the nervous system. MindSpace supports comfort—never clinical treatment.',
    actionTip: 'Seek medical care for any physical breathing worsening.',
    tone: 'blue',
  })

  return cards
}

export function MentalHealthFlashcards({
  moodScore,
  emotions,
  basedOnLabel,
}: MentalHealthFlashcardsProps) {
  const cards = buildFlashcards(moodScore, emotions)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    setIndex(0)
    setFlipped(false)
  }, [moodScore, emotions.join(',')])

  const current = cards[index] || cards[0]

  const prevCard = () => {
    setFlipped(false)
    setIndex((i) => (i - 1 + cards.length) % cards.length)
  }

  const nextCard = () => {
    setFlipped(false)
    setIndex((i) => (i + 1) % cards.length)
  }

  const toneBg =
    current.tone === 'coral'
      ? 'from-[#FFE5DA] to-[#FFF4E9] border-[#FF796D]/45'
      : current.tone === 'blue'
        ? 'from-[#E6F4FC] to-[#FFF4E9] border-[#A8D8F0]'
        : 'from-[#EAE6FD] to-[#FFF4E9] border-[#7765E8]/40'

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sparkles className="w-4 h-4 text-[#7765E8]" aria-hidden="true" />
              Informative Wellbeing Flashcards
            </CardTitle>
            <CardDescription>
              Tailored to {basedOnLabel} · Informational support only (not a diagnosis).
            </CardDescription>
          </div>
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-[#EAE6FD] text-[#25213F] w-fit">
            Card {index + 1} / {cards.length}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${current.id}-${flipped ? 'back' : 'front'}`}
            initial={{ opacity: 0.8, rotateX: flipped ? -8 : 8 }}
            animate={{ opacity: 1, rotateX: 0 }}
            exit={{ opacity: 0.8 }}
            transition={{ duration: 0.22 }}
            onClick={() => setFlipped((f) => !f)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setFlipped((f) => !f)}
            aria-label={`Wellbeing flashcard: ${current.title}. Press Enter to flip.`}
            className={`cursor-pointer rounded-[20px] border bg-gradient-to-br p-6 min-h-[190px] flex flex-col justify-between shadow-card hover:shadow-card-hover transition-all ${toneBg}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7765E8]">
                {current.category}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#524D6E]">
                <RotateCw className="w-3 h-3" aria-hidden="true" />
                {flipped ? 'Guidance (Tap to flip)' : 'Tap to flip'}
              </span>
            </div>

            {!flipped ? (
              <div className="py-4 space-y-1.5">
                <h3 className="font-heading text-md sm:text-lg font-bold text-[#25213F]">
                  {current.title}
                </h3>
                <p className="text-xs text-[#524D6E] leading-relaxed">{current.frontPrompt}</p>
              </div>
            ) : (
              <div className="py-3 space-y-2.5">
                <p className="text-xs sm:text-sm font-medium text-[#25213F] leading-relaxed">
                  {current.backGuidance}
                </p>
                <p className="text-2xs font-semibold text-[#7765E8] bg-white/80 px-3 py-1.5 rounded-[10px] border border-[#E8DDD4]">
                  Tip: {current.actionTip}
                </p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={prevCard}>
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={nextCard}>
              <span>Next</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => setFlipped((f) => !f)}>
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{flipped ? 'Show Question' : 'Flip Card'}</span>
          </Button>
        </div>

        {moodScore <= 2 && (
          <div className="p-3 rounded-[12px] bg-[#25213F] text-white text-[11px] flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#FF796D] shrink-0" aria-hidden="true" />
              <span>Need someone to talk to? India Tele-MANAS mental health helpline is free 24/7.</span>
            </span>
            <a
              href="tel:14416"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FF796D] text-[#25213F] font-bold hover:opacity-90"
            >
              <Phone className="w-3 h-3" aria-hidden="true" />
              Call 14416
            </a>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
