import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import {
  Compass,
  Lock,
  Share2,
  Play,
  Pause,
  Square,
  Volume2,
  VolumeX,
  AlertTriangle,
  CheckCircle2,
  Accessibility,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'
import { apiFetch } from '@/lib/api'
import { BreathingHumanFigure, BreathPhase } from '@/components/illustrations/BreathingHumanFigure'
import { MentalHealthFlashcards } from '@/features/mindspace/MentalHealthFlashcards'

interface WellnessEntry {
  id: string
  answers: {
    mood_score: number
    emotions: string[]
    note?: string
  }
  score: number
  shared: boolean
  created_at: string
}

const MOOD_LEVELS = [
  { score: 1, label: 'Low' },
  { score: 2, label: 'Tired' },
  { score: 3, label: 'Okay' },
  { score: 4, label: 'Good' },
  { score: 5, label: 'Very Good' },
]

const EMOTION_CHIPS = ['Calm', 'Hopeful', 'Tired', 'Anxious', 'Stressed', 'Grateful']
const DURATIONS = [
  { label: '1 min', seconds: 60 },
  { label: '3 min', seconds: 180 },
  { label: '5 min', seconds: 300 },
]

export default function MindSpacePage() {
  const { user } = useAuth()
  const [history, setHistory] = useState<WellnessEntry[]>([])
  const [moodScore, setMoodScore] = useState<number>(3)
  const [emotions, setEmotions] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  // Guided breathing session state (never autoplays)
  const [durationSec, setDurationSec] = useState<number>(60)
  const [remainingSec, setRemainingSec] = useState<number>(60)
  const [sessionState, setSessionState] = useState<'idle' | 'running' | 'paused'>('idle')
  const [breathPhase, setBreathPhase] = useState<BreathPhase>('Ready')
  const [soundOn, setSoundOn] = useState<boolean>(false)
  const [textOnly, setTextOnly] = useState<boolean>(() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    } catch {
      return false
    }
  })

  const phaseTickRef = useRef<number>(0)

  const playSoftTone = (freq: number) => {
    if (!soundOn) return
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new AudioCtx()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.03, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.55)
    } catch {
      // Ignore Web Audio errors
    }
  }

  const fetchHistory = async () => {
    if (!user) return
    try {
      const resp = await apiFetch('/api/v1/wellness/history')
      if (resp.ok) {
        setHistory(await resp.json())
      }
    } catch (err) {
      console.error('Failed to load MindSpace history:', err)
    }
  }

  useEffect(() => {
    fetchHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Comfortable 10s cycle: 4s Inhale -> 2s Gentle Pause -> 4s Exhale
  useEffect(() => {
    if (sessionState !== 'running') return

    const interval = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setSessionState('idle')
          setBreathPhase('Ready')
          phaseTickRef.current = 0
          return durationSec
        }
        return prev - 1
      })

      phaseTickRef.current = (phaseTickRef.current + 1) % 10
      const t = phaseTickRef.current
      if (t === 0) {
        setBreathPhase('Inhale')
        playSoftTone(432)
      } else if (t === 4) {
        setBreathPhase('Pause')
      } else if (t === 6) {
        setBreathPhase('Exhale')
        playSoftTone(324)
      }
    }, 1000)

    return () => window.clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionState, durationSec, soundOn])

  const startSession = () => {
    phaseTickRef.current = 0
    if (sessionState === 'idle') {
      setRemainingSec(durationSec)
    }
    setBreathPhase('Inhale')
    playSoftTone(432)
    setSessionState('running')
  }

  const pauseSession = () => {
    setSessionState('paused')
  }

  const stopSession = () => {
    setSessionState('idle')
    setBreathPhase('Ready')
    phaseTickRef.current = 0
    setRemainingSec(durationSec)
  }

  const selectDuration = (secs: number) => {
    setDurationSec(secs)
    if (sessionState === 'idle') {
      setRemainingSec(secs)
    }
  }

  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const toggleEmotion = (chip: string) => {
    setEmotions((prev) =>
      prev.includes(chip) ? prev.filter((e) => e !== chip) : [...prev, chip]
    )
  }

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSubmitting(true)
    setSavedMsg(null)
    try {
      const resp = await apiFetch('/api/v1/wellness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mood_score: moodScore,
          emotions,
          note,
          shared: false,
        }),
      })
      if (resp.ok) {
        setNote('')
        setEmotions([])
        setSavedMsg('Mood check-in saved privately.')
        await fetchHistory()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const toggleShare = async (entry: WellnessEntry) => {
    if (!user) return
    const resp = await apiFetch(`/api/v1/wellness/${entry.id}/share`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shared: !entry.shared }),
    })
    if (resp.ok) {
      await fetchHistory()
    }
  }

  const chartData = history.map((h) => ({
    date: new Date(h.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    mood: h.score || h.answers?.mood_score || 3,
  }))

  const latestEntry = history.length > 0 ? history[history.length - 1] : null
  const activeFlashcardScore = latestEntry ? (latestEntry.score ?? latestEntry.answers?.mood_score ?? moodScore) : moodScore
  const activeFlashcardEmotions = latestEntry && latestEntry.answers?.emotions?.length ? latestEntry.answers.emotions : emotions
  const activeFlashcardLabel = latestEntry
    ? `your latest check-in (Mood ${activeFlashcardScore}/5)`
    : `your current selection (Mood ${moodScore}/5)`

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-bold text-[#25213F] flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#7765E8]" aria-hidden="true" />
            MindSpace
          </h1>
          <p className="text-xs text-[#524D6E] mt-1">
            Personal emotional wellbeing companion. Private by default — never affects clinical priority.
          </p>
        </div>
        <Link to="/emergency">
          <Button variant="outline" size="sm" className="border-emergency/40 text-emergency hover:bg-emergency/10">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Need urgent help?</span>
          </Button>
        </Link>
      </div>

      {/* Safety Notice */}
      <div className="p-4 rounded-[16px] bg-[#FFE5DA]/60 border border-[#FF796D]/40 text-xs text-[#25213F] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-bold">Wellness support only — not a treatment for respiratory illness</p>
          <p className="text-[#524D6E] mt-0.5">
            Breathe naturally and comfortably. Stop immediately if you feel dizzy or uncomfortable, and do not use this exercise during severe breathing difficulty.
          </p>
        </div>
      </div>

      {/* Guided Breathing Session */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle>Take a moment for yourself.</CardTitle>
              <CardDescription>A gentle guided breathing session (4s inhale · 2s gentle pause · 4s exhale).</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTextOnly((v) => !v)}
                aria-pressed={textOnly}
              >
                <Accessibility className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{textOnly ? 'Show Visual' : 'Text Instructions'}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSoundOn((v) => !v)}
                aria-label={soundOn ? 'Mute breathing tone' : 'Enable soft breathing tone'}
              >
                {soundOn ? <Volume2 className="w-4 h-4 text-[#7765E8]" /> : <VolumeX className="w-4 h-4 text-[#7E7899]" />}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-6">
            <BreathingHumanFigure
              phase={breathPhase}
              isRunning={sessionState === 'running'}
              textOnly={textOnly}
            />
          </div>

          <div className="md:col-span-6 space-y-5">
            <div className="p-4 rounded-[16px] bg-[#FFF4E9] border border-[#E8DDD4] flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#7765E8]">
                  Current Phase
                </p>
                <p className="font-heading text-xl font-extrabold text-[#25213F] mt-0.5">
                  {breathPhase}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#7E7899]">
                  Remaining
                </p>
                <p className="font-mono text-xl font-bold text-[#25213F] mt-0.5">
                  {formatClock(remainingSec)}
                </p>
              </div>
            </div>

            {/* Duration Selector */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#25213F]">Session Duration</p>
              <div className="flex gap-2">
                {DURATIONS.map((d) => (
                  <button
                    key={d.seconds}
                    type="button"
                    disabled={sessionState === 'running'}
                    onClick={() => selectDuration(d.seconds)}
                    className={`flex-1 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                      durationSec === d.seconds
                        ? 'bg-[#25213F] text-white border-[#25213F]'
                        : 'bg-white text-[#524D6E] border-[#E8DDD4] hover:border-[#7765E8]'
                    } disabled:opacity-50`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Controls: Start / Pause / Resume / Stop */}
            <div className="flex flex-wrap gap-2.5">
              {sessionState === 'idle' && (
                <Button type="button" variant="violet" className="flex-1" onClick={startSession}>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Start Session</span>
                </Button>
              )}
              {sessionState === 'running' && (
                <Button type="button" variant="coral" className="flex-1" onClick={pauseSession}>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pause</span>
                </Button>
              )}
              {sessionState === 'paused' && (
                <Button type="button" variant="violet" className="flex-1" onClick={startSession}>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Resume</span>
                </Button>
              )}
              {sessionState !== 'idle' && (
                <Button type="button" variant="outline" onClick={stopSession}>
                  <Square className="w-4 h-4" aria-hidden="true" />
                  <span>Stop</span>
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Result-Aware Mental Health Flashcards */}
      <MentalHealthFlashcards
        moodScore={activeFlashcardScore}
        emotions={activeFlashcardEmotions}
        basedOnLabel={activeFlashcardLabel}
      />

      {/* Mood Check-in + History */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Lock className="w-4 h-4 text-[#7765E8]" aria-hidden="true" />
              Private Mood Check-In
            </CardTitle>
            <CardDescription>
              Saved privately to your account unless you explicitly choose to share an entry.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCheckIn} className="space-y-4">
              {savedMsg && (
                <div className="p-3 rounded-[12px] bg-[#EAE6FD] text-xs font-medium text-[#25213F] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#7765E8]" aria-hidden="true" />
                  <span>{savedMsg}</span>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-[#25213F] mb-2">How are you feeling?</p>
                <div className="grid grid-cols-5 gap-2">
                  {MOOD_LEVELS.map((m) => (
                    <button
                      key={m.score}
                      type="button"
                      onClick={() => setMoodScore(m.score)}
                      className={`py-2 px-1 rounded-[10px] text-center border text-[11px] font-semibold transition-all ${
                        moodScore === m.score
                          ? 'bg-[#25213F] text-white border-[#25213F]'
                          : 'bg-[#FFF4E9] text-[#524D6E] border-[#E8DDD4]'
                      }`}
                    >
                      <span className="block font-mono text-sm">{m.score}</span>
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#25213F] mb-2">Emotions (Optional)</p>
                <div className="flex flex-wrap gap-2">
                  {EMOTION_CHIPS.map((chip) => {
                    const active = emotions.includes(chip)
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => toggleEmotion(chip)}
                        className={`px-3 py-1 rounded-full text-2xs font-semibold border transition-colors ${
                          active
                            ? 'bg-[#7765E8] text-white border-[#7765E8]'
                            : 'bg-white text-[#524D6E] border-[#E8DDD4]'
                        }`}
                      >
                        {chip}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#25213F] mb-1">Personal Reflection</label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Write a brief note for yourself..."
                  className="w-full px-3 py-2 text-xs rounded-[12px] border border-[#E8DDD4] bg-[#FFF4E9] focus:outline-none focus:ring-2 focus:ring-[#7765E8]"
                />
              </div>

              <Button type="submit" variant="default" className="w-full" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Private Check-in'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Your Wellbeing Trend &amp; Entries</CardTitle>
            <CardDescription>Toggle sharing per entry if you wish your clinician to see it.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {chartData.length > 0 && (
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8DDD4" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis domain={[1, 5]} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="mood" stroke="#7765E8" fill="#EAE6FD" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {history.length === 0 ? (
              <p className="text-xs text-[#524D6E] bg-[#FFF4E9] p-4 rounded-[12px] border border-[#E8DDD4]">
                No check-ins recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {history.slice().reverse().map((entry) => (
                  <div key={entry.id} className="p-3 rounded-[12px] bg-[#FFF4E9] border border-[#E8DDD4] flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#25213F]">
                          Mood {entry.score ?? entry.answers?.mood_score}/5
                        </span>
                        <Badge variant={entry.shared ? 'default' : 'outline'}>
                          {entry.shared ? 'Shared with Clinician' : 'Private'}
                        </Badge>
                      </div>
                      {entry.answers?.note && (
                        <p className="text-2xs text-[#524D6E] mt-1">{entry.answers.note}</p>
                      )}
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={() => toggleShare(entry)}>
                      <Share2 className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                      <span>{entry.shared ? 'Make Private' : 'Share'}</span>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
