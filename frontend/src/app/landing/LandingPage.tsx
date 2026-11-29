import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useScroll, useSpring } from 'motion/react'
import {
  ArrowRight,
  Stethoscope,
  ShieldCheck,
  Activity,
  Sparkles,
  Compass,
  Upload,
  AlertTriangle,
  Eye,
  HeartPulse,
  Bandage,
  WifiOff,
  PhoneCall,
  Calendar,
  FileText,
  Lock,
  HeartHandshake,
  MapPin,
} from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { PublicHeader } from '@/components/brand/PublicHeader'
import { SiteFooter } from '@/components/brand/SiteFooter'
import { HeroLungsIllustration } from '@/components/illustrations/HeroLungsIllustration'
import { IntroSplash } from '@/components/illustrations/IntroSplash'
import { BreathingHumanFigure } from '@/components/illustrations/BreathingHumanFigure'
import { Button } from '@/components/ui/button'

const FOUR_STAGES = [
  {
    num: '01',
    title: 'Patient shares symptoms or medical images',
    desc: 'Guided bilingual questionnaires and EXIF-stripped uploads capture clear clinical context.',
    surface: 'bg-[#FFE5DA]/65 border-[#FF796D]/40',
    badge: 'bg-[#FF796D] text-[#25213F]',
  },
  {
    num: '02',
    title: 'AI assists with preliminary assessment',
    desc: 'DenseNet-121 chest X-ray screening and rule-based safety gates evaluate urgency.',
    surface: 'bg-[#EAE6FD]/80 border-[#7765E8]/35',
    badge: 'bg-[#7765E8] text-white',
  },
  {
    num: '03',
    title: 'Healthcare professional reviews relevant information',
    desc: 'Authorized clinicians inspect cases, claim referrals, and record audited decisions.',
    surface: 'bg-[#E6F4FC]/80 border-[#A8D8F0]',
    badge: 'bg-[#25213F] text-[#A8D8F0]',
  },
  {
    num: '04',
    title: 'Patient receives guidance and follow-up support',
    desc: 'Appointments, referral timelines, and MindSpace wellness stay connected in one place.',
    surface: 'bg-surface border-[#E8DDD4]',
    badge: 'bg-[#25213F] text-white',
  },
]

const SERVICES = [
  {
    icon: Upload,
    title: 'Chest X-ray Assistance',
    desc: '8-point image quality gate, ResNetAE OOD check, and clinician-only DenseNet-121 insights.',
    href: '/patient/respiratory',
  },
  {
    icon: Sparkles,
    title: 'Skin Assessment',
    desc: 'Structured skin symptom triage with compressed photo documentation for clinician review.',
    href: '/patient/assistant',
  },
  {
    icon: Eye,
    title: 'Eye Health',
    desc: 'Early warning sign screening for vision changes, discharge, pain, or eye injury.',
    href: '/patient/assistant',
  },
  {
    icon: Bandage,
    title: 'Wound Assessment',
    desc: 'Risk categorization for cuts, burns, and localized infections with emergency override.',
    href: '/patient/assistant',
  },
  {
    icon: HeartPulse,
    title: 'Respiratory Health',
    desc: 'End-to-end breathing check-ins, SpO2 screening, and priority-tiered clinical coordination.',
    href: '/patient/respiratory',
  },
  {
    icon: Stethoscope,
    title: 'Smart Symptom Assistant',
    desc: 'Bilingual English & Hindi guided triage into Low, Moderate, or High Risk next steps.',
    href: '/patient/assistant',
  },
]

export default function LandingPage() {
  const navigate = useNavigate()
  const { loginDemo } = useAuth()
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 24, restDelta: 0.001 })

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
      return sessionStorage.getItem('responda_intro_seen') !== '1'
    } catch {
      return false
    }
  })

  const handleIntroComplete = () => {
    try {
      sessionStorage.setItem('responda_intro_seen', '1')
    } catch {
      // ignore
    }
    setShowIntro(false)
  }

  const handleDemoLogin = async (role: 'patient' | 'clinician' | 'asha') => {
    const ok = await loginDemo(role)
    if (!ok) return
    if (role === 'asha') navigate('/asha/overview')
    else navigate(role === 'patient' ? '/patient/overview' : '/doctor/overview')
  }

  return (
    <div className="min-h-screen bg-[#FFF4E9] bg-paper-grain text-[#25213F] flex flex-col">
      {showIntro && <IntroSplash onComplete={handleIntroComplete} />}

      <motion.div
        style={{ scaleX, transformOrigin: '0%' }}
        className="fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#FF796D] via-[#7765E8] to-[#A8D8F0] z-50 pointer-events-none"
        aria-hidden="true"
      />

      <PublicHeader />

      <main className="flex-1">
        {/* 1. HERO */}
        <section className="relative overflow-hidden">
          <img
            src="/images/airflow-ribbon-bg.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none select-none"
          />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 items-center relative z-10">
            <motion.div
              initial={{ opacity: 0.95, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EAE6FD] border border-[#7765E8]/35 text-[#25213F] text-2xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-[#7765E8]" aria-hidden="true" />
                <span>Connected Community &amp; Clinical Healthcare</span>
              </div>

              <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-[#25213F] tracking-tight leading-[1.1]">
                Healthcare Should Reach Everyone. Not Just Hospitals.
              </h1>

              <p className="text-base text-[#524D6E] leading-relaxed max-w-xl">
                RESPONDA connects patients, intelligent health assistance and healthcare professionals to make early assessment and timely care more accessible.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link to="/register">
                  <Button variant="coral" size="lg">
                    <span>Start Your Health Journey</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </Link>
                <a href="#how-it-works">
                  <Button variant="outline" size="lg">
                    <span>Explore How It Works</span>
                  </Button>
                </a>
              </div>

              {/* Instant 1-Click Demonstration Access */}
              <div className="pt-3 border-t border-[#E8DDD4] space-y-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7E7899]">
                  Instant Demonstration Access
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => handleDemoLogin('patient')}>
                    <span>Demo Patient Portal</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => handleDemoLogin('asha')}>
                    <HeartHandshake className="w-3.5 h-3.5 text-[#FF796D]" aria-hidden="true" />
                    <span>Demo ASHA Mode</span>
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => handleDemoLogin('clinician')}>
                    <Stethoscope className="w-3.5 h-3.5 text-[#7765E8]" aria-hidden="true" />
                    <span>Demo Clinician Console</span>
                  </Button>
                </div>
              </div>
            </motion.div>

            <div className="lg:col-span-6">
              <HeroLungsIllustration />
            </div>
          </div>
        </section>

        {/* 2. HEALTHCARE PROBLEM */}
        <section id="problem" className="bg-surface border-y border-[#E8DDD4] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <span className="text-2xs font-bold uppercase tracking-wider text-[#FF796D]">
                The Healthcare Problem
              </span>
              <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#25213F]">
                Early warning signs shouldn&apos;t wait for a distant hospital visit.
              </h2>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {[
                {
                  title: 'Delayed identification of health concerns',
                  desc: 'Families often wait until symptoms become severe because structured guidance is unavailable nearby.',
                  img: '/images/community-conditions.jpg',
                },
                {
                  title: 'Limited access to specialists',
                  desc: 'Clinicians and radiologists are concentrated in cities while community clinics need organized context.',
                  img: '/images/connected-care-flow.jpg',
                },
                {
                  title: 'Long journeys for basic medical assessments',
                  desc: 'Patients travel hours without knowing urgency, facility readiness, or which documents to carry.',
                  img: '/images/asha-community-care.jpg',
                },
              ].map((item) => (
                <div key={item.title} className="rounded-[20px] bg-[#FFF4E9] border border-[#E8DDD4] overflow-hidden flex flex-col">
                  <img src={item.img} alt={item.title} className="w-full h-40 object-cover" />
                  <div className="p-5 space-y-1.5">
                    <h3 className="font-heading text-base font-bold text-[#25213F]">{item.title}</h3>
                    <p className="text-xs text-[#524D6E] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. HOW RESPONDA WORKS (4-STAGE ANIMATED JOURNEY) */}
        <section id="how-it-works" className="py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <span className="text-2xs font-bold uppercase tracking-wider text-[#7765E8]">
                  How RESPONDA Works
                </span>
                <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#25213F]">
                  Four connected stages from first symptom to follow-up care.
                </h2>
              </div>
              <Link to="/architecture">
                <Button variant="outline" size="sm">View Technical Architecture →</Button>
              </Link>
            </div>

            <div className="relative grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FOUR_STAGES.map((stage, idx) => (
                <motion.div
                  key={stage.num}
                  initial={{ opacity: 0.92, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.08 }}
                  className={`rounded-[20px] border p-5 space-y-3 ${stage.surface}`}
                >
                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${stage.badge}`}>
                    Stage {stage.num}
                  </span>
                  <h3 className="font-heading text-sm font-bold text-[#25213F]">{stage.title}</h3>
                  <p className="text-xs text-[#524D6E] leading-relaxed">{stage.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. HEALTHCARE SERVICES */}
        <section id="services" className="bg-surface border-y border-[#E8DDD4] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="space-y-2 max-w-2xl">
              <span className="text-2xs font-bold uppercase tracking-wider text-[#7765E8]">
                Healthcare Services
              </span>
              <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#25213F]">
                Targeted tools built for real patient and community workflows.
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {SERVICES.map((svc) => {
                const Icon = svc.icon
                return (
                  <Link
                    key={svc.title}
                    to={svc.href}
                    className="group p-5 rounded-[20px] bg-[#FFF4E9] border border-[#E8DDD4] hover:border-[#7765E8] transition-all space-y-2.5"
                  >
                    <div className="w-10 h-10 rounded-[12px] bg-[#EAE6FD] text-[#7765E8] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-heading text-base font-bold text-[#25213F] group-hover:text-[#7765E8] transition-colors">
                      {svc.title}
                    </h3>
                    <p className="text-xs text-[#524D6E] leading-relaxed">{svc.desc}</p>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>

        {/* 5. RURAL HEALTHCARE ACCESS */}
        <section id="rural-care" className="py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFE5DA] text-[#25213F] text-2xs font-bold">
                <WifiOff className="w-3.5 h-3.5 text-[#FF796D]" />
                <span>RESPONDA Community Care</span>
              </span>
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#25213F]">
                Healthcare Access, Beyond Connectivity.
              </h2>
              <p className="text-sm text-[#524D6E] leading-relaxed">
                Built as an installable offline-first PWA for rural clinics and ASHA community health workers—storing drafts locally in IndexedDB and syncing safely when internet returns.
              </p>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                {[
                  'Offline-first PWA & local draft queue',
                  'English & Hindi bilingual support + voice',
                  'Role-scoped ASHA Worker Mode',
                  'Compressed, EXIF-stripped photo uploads',
                  'Closed-loop referral tracking',
                  'PHC / CHC / District Hospital navigation',
                ].map((point) => (
                  <div key={point} className="p-3 rounded-[12px] bg-surface border border-[#E8DDD4] font-semibold text-[#25213F]">
                    ✓ {point}
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <Button variant="violet" onClick={() => handleDemoLogin('asha')}>
                  <HeartHandshake className="w-4 h-4 mr-1.5" />
                  <span>Explore ASHA Workspace</span>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <img
                src="/images/asha-community-care.jpg"
                alt="ASHA worker assisting rural family with RESPONDA"
                className="w-full rounded-[24px] border border-[#E8DDD4] shadow-card object-cover"
              />
            </div>
          </div>
        </section>

        {/* 6. PATIENT EXPERIENCE PREVIEW */}
        <section className="bg-surface border-y border-[#E8DDD4] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-2xs font-bold uppercase tracking-wider text-[#7765E8]">
                  Patient Experience
                </span>
                <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#25213F]">
                  Everything a patient needs in one calm portal.
                </h2>
              </div>
              <Button variant="secondary" size="sm" onClick={() => handleDemoLogin('patient')}>
                Open Live Patient Portal →
              </Button>
            </div>

            <div className="rounded-[24px] bg-[#FFF4E9] border border-[#E8DDD4] p-6 grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { icon: FileText, title: 'Health Records', desc: 'Searchable X-ray reports, notes & assessments' },
                { icon: Activity, title: 'Recent Assessments', desc: 'Low / Moderate / High Risk triage summaries' },
                { icon: Calendar, title: 'Appointments', desc: 'Book, reschedule & cancel clinician visits' },
                { icon: MapPin, title: 'Referrals', desc: '5-stage clinic-to-specialist timeline' },
                { icon: PhoneCall, title: 'Emergency 112', desc: 'Instant 112 call & trusted contacts' },
              ].map((card) => {
                const Icon = card.icon
                return (
                  <div key={card.title} className="bg-surface rounded-[16px] p-4 border border-[#E6DFEE] space-y-2">
                    <Icon className="w-5 h-5 text-[#7765E8]" />
                    <p className="font-heading text-sm font-bold text-[#25213F]">{card.title}</p>
                    <p className="text-xs text-[#524D6E]">{card.desc}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 7. EMERGENCY ASSISTANCE */}
        <section className="py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="rounded-[24px] bg-[#25213F] text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-[#FF796D] uppercase tracking-wider">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Emergency Assistance</span>
                </div>
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-white">
                  Need urgent medical help? Reach 112 or find nearby hospitals immediately.
                </h2>
                <p className="text-xs text-[#EAE6FD]/80">
                  Works even without logging in. Includes India emergency dialer (112), saved emergency contacts, and OpenStreetMap hospital directions.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <a
                  href="tel:112"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-[14px] bg-[#FF796D] text-white text-sm font-bold hover:bg-[#f0675b]"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>Call 112</span>
                </a>
                <Link to="/emergency">
                  <Button variant="outline" className="bg-white/10 text-white border-white/25 hover:bg-white/20">
                    Open Hospital Map
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 8. MINDSPACE */}
        <section className="bg-surface border-y border-[#E8DDD4] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-sm rounded-[24px] bg-[#FFF4E9] border border-[#E8DDD4] p-6">
                <BreathingHumanFigure phase="Inhale" isRunning={true} textOnly={false} />
              </div>
            </div>
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-[#7765E8]">
                <Compass className="w-4 h-4" />
                <span>MindSpace Wellness</span>
              </span>
              <h2 className="font-heading text-2xl font-extrabold text-[#25213F]">
                Guided breathing and calm reflection, kept completely private.
              </h2>
              <p className="text-sm text-[#524D6E] leading-relaxed">
                Health anxiety is real. MindSpace offers inhale–hold–exhale pacing, duration controls, and mood check-ins that remain private to you unless you explicitly choose to share.
              </p>
              <Link to="/login">
                <Button variant="outline">Explore MindSpace in Patient Portal</Button>
              </Link>
            </div>
          </div>
        </section>

        {/* 9. TRUST, PRIVACY AND RESPONSIBLE AI */}
        <section className="py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="space-y-2 max-w-2xl">
              <span className="text-2xs font-bold uppercase tracking-wider text-[#7765E8]">
                Trust, Privacy &amp; Responsible AI
              </span>
              <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#25213F]">
                Designed with explicit boundaries and human oversight.
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { icon: Lock, title: 'Role-Based Permissions', desc: 'Patients, ASHA workers, and clinicians see only authorized records.' },
                { icon: Stethoscope, title: 'Clinician Oversight', desc: 'AI insights assist clinicians and never issue autonomous diagnoses or prescriptions.' },
                { icon: ShieldCheck, title: 'Consent & Audit Logs', desc: 'Revocable patient consent and immutable audit trails protect sensitive access.' },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div key={item.title} className="bg-surface rounded-[18px] p-5 border border-[#E8DDD4] space-y-2">
                    <Icon className="w-5 h-5 text-[#7765E8]" />
                    <h3 className="font-heading text-sm font-bold text-[#25213F]">{item.title}</h3>
                    <p className="text-xs text-[#524D6E]">{item.desc}</p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 10. FINAL CALL TO ACTION */}
        <section className="bg-[#25213F] text-white py-14">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-5">
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-white">
              Your Health Journey Starts Here.
            </h2>
            <p className="text-sm text-[#EAE6FD]/80 max-w-xl mx-auto">
              Begin with guided symptom triage, connect with a clinician, or explore RESPONDA&apos;s community-first healthcare architecture.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Link to="/login">
                <Button variant="coral" size="lg">Access Patient Portal</Button>
              </Link>
              <Link to="/about">
                <Button variant="outline" size="lg" className="bg-white/10 text-white border-white/25 hover:bg-white/20">
                  Explore RESPONDA
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
