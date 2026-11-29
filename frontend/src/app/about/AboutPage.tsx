import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowRight,
  Cpu,
  GraduationCap,
  HeartPulse,
  Layers,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react'
import { PublicHeader } from '@/components/brand/PublicHeader'
import { SiteFooter } from '@/components/brand/SiteFooter'
import { SocialLinks } from '@/components/brand/SocialLinks'
import { JourneyStoryBar } from '@/components/story/JourneyStoryBar'
import { Button } from '@/components/ui/button'
import { socialLinks } from '@/config/socialLinks'

const sprintTimeline = [
  {
    hour: 'Hours 00 – 05',
    title: 'Clinical Safety & Architecture',
    detail:
      'Defined deterministic triage rules, client-side emergency routing, and role-isolated schemas so patient records and AI telemetry remain separated.',
  },
  {
    hour: 'Hours 05 – 12',
    title: 'Quality Gate & TorchXRayVision Pipeline',
    detail:
      'Built the 8-stage technical image quality gate with ResNetAE out-of-distribution checks and DenseNet-121 CPU inference that never fail open.',
  },
  {
    hour: 'Hours 12 – 18',
    title: 'Clinician Console, Referrals & MindSpace',
    detail:
      'Implemented explicit case claiming, mandatory override audit logs, referral lifecycle tracking, and a private-by-default MindSpace wellness vault.',
  },
  {
    hour: 'Hours 18 – 24',
    title: 'Unified Storytelling & Security Hardening',
    detail:
      'Crafted the Coral × Violet × Blue × Warm Ivory experience, HttpOnly cookie + CSRF protection, automated tests, and verification.',
  },
]

const teamMembers = [
  {
    initials: 'UP',
    name: 'Umang Patel',
    role: 'Developer',
    institution: 'VIT Bhopal University',
    accent: 'bg-[#FF806E] text-[#292344]',
    links: socialLinks.umang,
  },
  {
    initials: 'AC',
    name: 'Acheev',
    role: 'Developer',
    institution: 'VIT Bhopal University',
    accent: 'bg-[#8065E8] text-white',
    links: socialLinks.acheev,
  },
]

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#FFF9F3] bg-paper-grain text-[#292A36] flex flex-col">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero Story */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-14 pb-10 text-center space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EAE4FF] border border-[#8065E8]/30 text-[#292344] text-2xs font-semibold"
          >
            <GraduationCap className="w-3.5 h-3.5 text-[#8065E8]" aria-hidden="true" />
            <span>VIT Bhopal University • 24-Hour Hackathon Project</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05 }}
            className="font-heading text-xl sm:text-2xl font-extrabold text-[#292344] tracking-tight"
          >
            From a breath to a better-informed decision.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="text-base text-[#55536B] leading-relaxed max-w-3xl mx-auto"
          >
            RESPONDA was built at <strong className="text-[#292344]">VIT Bhopal University</strong> during
            a 24-hour hackathon to explore how AI-assisted respiratory insights, fail-closed image
            validation, and human clinician oversight can connect into one clear patient journey.
          </motion.p>
        </section>

        {/* Continuous 6-Stage Journey */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
          <JourneyStoryBar activeStage={6} />
        </section>

        {/* Three Pillars */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14 grid md:grid-cols-3 gap-6">
          {[
            {
              icon: HeartPulse,
              title: 'The Problem We Explore',
              body: 'Respiratory care often feels fragmented across symptom notes, unverified image uploads, and disconnected clinic updates.',
              accent: 'bg-[#FFE1D4] text-[#292344]',
            },
            {
              icon: Cpu,
              title: 'How Our Technology Works',
              body: 'Every chest image passes an 8-check technical quality gate and ResNetAE OOD check before TorchXRayVision DenseNet-121 generates research-oriented telemetry.',
              accent: 'bg-[#EAE4FF] text-[#292344]',
            },
            {
              icon: Stethoscope,
              title: 'Human Judgment First',
              body: 'Deterministic clinical rules drive triage priority. AI outputs never downgrade urgency, and authorized clinicians own every decision.',
              accent: 'bg-[#E3F2FF] text-[#292344]',
            },
          ].map((card, idx) => {
            const Icon = card.icon
            return (
              <motion.div
                key={card.title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.08 }}
                className="rounded-[22px] bg-surface border border-[#E6DFEE] p-6 shadow-card"
              >
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center mb-4 ${card.accent}`}>
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="font-heading text-md font-bold text-[#292344] mb-2">{card.title}</h2>
                <p className="text-xs text-[#55536B] leading-relaxed">{card.body}</p>
              </motion.div>
            )
          })}
        </section>

        {/* Team Members Section */}
        <section className="bg-surface border-y border-[#E6DFEE] py-14">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="mb-8">
              <span className="text-2xs font-bold uppercase tracking-wider text-[#8065E8]">
                The Team
              </span>
              <h2 className="font-heading text-lg sm:text-xl font-bold text-[#292344] mt-1">
                Built by student developers at VIT Bhopal University
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-6">
              {teamMembers.map((member) => (
                <div
                  key={member.name}
                  className="rounded-[22px] bg-[#FFF9F3] border border-[#E6DFEE] p-6 shadow-card flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-14 h-14 rounded-2xl flex items-center justify-center font-heading font-extrabold text-md shrink-0 ${member.accent}`}
                      aria-hidden="true"
                    >
                      {member.initials}
                    </div>
                    <div>
                      <h3 className="font-heading text-md font-bold text-[#292344]">{member.name}</h3>
                      <p className="text-xs font-medium text-[#8065E8]">{member.role}</p>
                      <p className="text-[11px] text-[#55536B] mt-0.5">{member.institution}</p>
                    </div>
                  </div>
                  <SocialLinks
                    github={member.links.github}
                    linkedin={member.links.linkedin}
                    instagram={member.links.instagram}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive 24-Hour Hackathon Timeline */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-2xs font-bold uppercase tracking-wider text-[#FF806E]">
                24-Hour Hackathon Origin
              </span>
              <h2 className="font-heading text-lg sm:text-xl font-bold text-[#292344] mt-1">
                From first sketch to connected platform
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAE4FF] text-[#292344] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#8065E8]" aria-hidden="true" />
              Umang Patel &amp; Acheev
            </span>
          </div>

          <div className="space-y-4">
            {sprintTimeline.map((item, idx) => (
              <motion.div
                key={item.hour}
                initial={{ opacity: 0.95, x: -8 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.3, delay: idx * 0.04 }}
                className="rounded-[18px] bg-surface border border-[#E6DFEE] p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-[#8065E8] transition-colors shadow-card"
              >
                <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-full bg-[#292344] text-[#EAE4FF] shrink-0 w-fit">
                  {item.hour}
                </span>
                <div>
                  <h3 className="font-heading text-sm font-bold text-[#292344]">{item.title}</h3>
                  <p className="text-xs text-[#55536B] mt-1 leading-relaxed">{item.detail}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Ethics Box */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-14">
          <div className="rounded-[24px] bg-gradient-to-br from-[#EAE4FF] via-[#FFF9F3] to-[#FFE1D4] border border-[#E6DFEE] p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#292344]">
                <ShieldCheck className="w-4 h-4 text-[#8065E8]" aria-hidden="true" />
                <span>AI-Assisted Respiratory Health Technology</span>
              </div>
              <h2 className="font-heading text-lg font-bold text-[#292344]">
                Crafted for transparent, human-centered healthcare exploration.
              </h2>
              <p className="text-xs text-[#55536B] leading-relaxed">
                RESPONDA is a demonstration prototype. It is not a certified medical device and
                never replaces qualified clinical judgment.
              </p>
            </div>
            <Link to="/" className="shrink-0">
              <Button variant="default" size="lg">
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>Explore Platform</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
