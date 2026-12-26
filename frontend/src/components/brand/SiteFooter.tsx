import { Link } from 'react-router-dom'
import { Sparkles, GraduationCap, HeartPulse } from 'lucide-react'
import { RespondaLogo } from '@/components/brand/RespondaLogo'
import { SocialLinks } from '@/components/brand/SocialLinks'
import { socialLinks } from '@/config/socialLinks'

interface SiteFooterProps {
  compact?: boolean
}

export function SiteFooter({ compact = false }: SiteFooterProps) {
  if (compact) {
    return (
      <footer className="bg-[#25213F] text-[#EAE6FD] border-t border-[#7765E8]/25 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px]">
          <div className="flex items-center gap-3">
            <RespondaLogo size="sm" inverted />
            <span className="text-[#91C8F5] hidden sm:inline">
              From a breath to a better-informed decision.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[#EAE4FF]/85 text-center">
            <span>
              Umang Patel &amp; Acheev • VIT Bhopal University • 24-Hour Hackathon • © 2026 RESPONDA
            </span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 text-[13px]">
              <span>Built by <span className="font-medium text-white">Acheev</span></span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <a
                href="https://github.com/Acheev-D"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#91C8F5] hover:text-white hover:underline transition-colors"
              >
                GitHub
              </a>
              <span className="text-white/30" aria-hidden="true">·</span>
              <a
                href="https://x.com/Acheev_D"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#91C8F5] hover:text-white hover:underline transition-colors"
              >
                X
              </a>
            </span>
          </div>
        </div>
      </footer>
    )
  }

  return (
    <footer className="bg-[#25213F] text-[#EAE6FD] border-t border-[#7765E8]/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid lg:grid-cols-12 gap-10 pb-10 border-b border-white/15">
          {/* Left: Brand & Story */}
          <div className="lg:col-span-5 space-y-4">
            <RespondaLogo size="md" inverted />
            <h2 className="font-heading text-lg sm:text-xl font-bold text-white leading-snug">
              From a breath to a better-informed decision.
            </h2>
            <p className="text-xs text-[#EAE4FF]/80 leading-relaxed">
              An innovative respiratory-health technology project exploring AI-assisted insights
              and connected clinical workflows.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF806E]/20 border border-[#FF806E]/40 text-[11px] font-semibold text-[#FFE1D4]">
                <Sparkles className="w-3.5 h-3.5 text-[#FF806E]" aria-hidden="true" />
                Built for a 24-Hour Hackathon
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#91C8F5]/20 border border-[#91C8F5]/35 text-[11px] font-semibold text-[#E3F2FF]">
                <GraduationCap className="w-3.5 h-3.5 text-[#91C8F5]" aria-hidden="true" />
                VIT Bhopal University
              </span>
            </div>
            <SocialLinks github={socialLinks.projectGithub} inverted />
          </div>

          {/* Middle: The Team */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="font-heading text-sm font-bold text-white uppercase tracking-wider">
              The Team
            </h3>
            <p className="text-xs text-[#EAE4FF]/85 leading-relaxed">
              Developed by <strong className="text-white">Umang Patel</strong> and{' '}
              <strong className="text-white">Acheev</strong> at{' '}
              <strong className="text-white">VIT Bhopal University</strong> during a 24-hour
              hackathon focused on responsible respiratory health technology.
            </p>
            <div className="pt-2 flex flex-wrap gap-4 text-xs font-medium">
              <Link to="/about" className="text-[#FF806E] hover:underline flex items-center">
                About RESPONDA
              </Link>
              <Link to="/emergency" className="text-[#91C8F5] hover:underline flex items-center">
                Emergency Guidance (112)
              </Link>
            </div>
          </div>

          {/* Right: Structured Project Credits */}
          <div className="lg:col-span-3 rounded-[18px] bg-white/5 border border-white/15 p-5 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#FF806E] font-semibold pb-1 border-b border-white/10">
              <HeartPulse className="w-4 h-4" aria-hidden="true" />
              <span>Project Credits</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#EAE4FF]/70">Project</span>
              <span className="font-semibold text-white">RESPONDA</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#EAE4FF]/70">Team</span>
              <span className="font-semibold text-white text-right">Umang Patel &amp; Acheev</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#EAE4FF]/70">Institution</span>
              <span className="font-semibold text-white text-right">VIT Bhopal University</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#EAE4FF]/70">Event</span>
              <span className="font-semibold text-white">24-Hour Hackathon</span>
            </div>
            <div className="pt-2 border-t border-white/10 text-[11px] text-[#91C8F5]">
              AI-Assisted Respiratory Health Technology
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#EAE4FF]/75">
          <p className="font-medium text-white">
            Built during 24 hours of ideas, creativity and innovation.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-[13px]">
            <span>Built by <span className="font-medium text-white">Acheev</span></span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <a
              href="https://github.com/Acheev-D"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#91C8F5] hover:text-white hover:underline transition-colors"
            >
              GitHub
            </a>
            <span className="text-white/30" aria-hidden="true">·</span>
            <a
              href="https://x.com/Acheev_D"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#91C8F5] hover:text-white hover:underline transition-colors"
            >
              X
            </a>
          </div>
          <p>Copyright © 2026 RESPONDA.</p>
        </div>
      </div>
    </footer>
  )
}
