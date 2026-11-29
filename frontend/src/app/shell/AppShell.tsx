import React, { useState } from 'react'
import { NavLink, Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  Heart,
  Stethoscope,
  Activity,
  Compass,
  FileText,
  User as UserIcon,
  AlertTriangle,
  Menu,
  X,
  ChevronRight,
  LogOut,
  ShieldCheck,
  ListOrdered,
  ClipboardPlus,
  RefreshCw,
  MapPin,
  Wifi,
  WifiOff,
  Languages,
} from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { Button } from '@/components/ui/button'
import { RespondaLogo } from '@/components/brand/RespondaLogo'
import { SiteFooter } from '@/components/brand/SiteFooter'
import { useAuth } from '@/features/auth/AuthContext'
import { useOffline } from '@/lib/communitySync'
import { useLanguage } from '@/lib/i18n'

interface AppShellProps {
  role?: 'patient' | 'clinician' | 'asha'
  children: React.ReactNode
}

export default function AppShell({ role = 'patient', children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, isLoading, logout } = useAuth()
  const { isOnline, pendingCount } = useOffline()
  const { lang, toggleLang, t } = useLanguage()

  if (!isLoading) {
    if (!user) {
      return <Navigate to="/" replace />
    }
    if (user.role !== role) {
      const target =
        user.role === 'asha'
          ? '/asha/overview'
          : user.role === 'clinician'
            ? '/doctor/overview'
            : '/patient/overview'
      return <Navigate to={target} replace />
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  const patientNav = [
    { name: t('Overview', 'अवलोकन'), href: '/patient/overview', icon: Activity },
    { name: t('Symptom Assistant', 'लक्षण सहायक'), href: '/patient/assistant', icon: Heart },
    { name: t('Health Records', 'स्वास्थ्य रिकॉर्ड'), href: '/patient/records', icon: FileText },
    { name: t('Appointments', 'अपॉइंटमेंट'), href: '/patient/appointments', icon: Stethoscope },
    { name: t('Referrals', 'रेफरल'), href: '/patient/referrals', icon: ListOrdered },
    { name: t('Wellness', 'माइंडस्पेस'), href: '/patient/mindspace', icon: Compass },
    { name: t('Profile', 'प्रोफ़ाइल'), href: '/patient/profile', icon: UserIcon },
  ]

  const clinicianNav = [
    { name: 'Overview', href: '/doctor/overview', icon: Activity },
    { name: 'Case Queue', href: '/doctor/queue', icon: Stethoscope },
    { name: 'Reviews', href: '/doctor/reviews', icon: FileText },
    { name: 'Referrals', href: '/doctor/referrals', icon: ListOrdered },
    { name: 'Activity', href: '/doctor/activity', icon: ShieldCheck },
  ]

  const ashaNav = [
    { name: t('Overview', 'अवलोकन'), href: '/asha/overview', icon: Activity },
    { name: t('New Assessment', 'नई जांच'), href: '/asha/assess', icon: ClipboardPlus },
    { name: t('Sync Queue', 'सिंक कतार'), href: '/asha/sync', icon: RefreshCw },
    { name: t('Referrals', 'रेफरल'), href: '/asha/referrals', icon: ListOrdered },
    { name: t('Facilities', 'स्वास्थ्य केंद्र'), href: '/asha/facilities', icon: MapPin },
  ]

  const navItems = role === 'clinician' ? clinicianNav : role === 'asha' ? ashaNav : patientNav

  return (
    <div className="min-h-screen bg-[#FFF9F3] bg-paper-grain flex flex-col">
      {/* Animated Coral-Violet-Blue Breathing Ribbon + Demo Banner */}
      <div className="sticky top-0 z-50">
        <div className="relative h-1 w-full bg-[#EAE4FF] overflow-hidden" aria-hidden="true">
          <motion.div
            className="h-full w-48 bg-gradient-to-r from-[#FF806E] via-[#8065E8] to-[#91C8F5]"
            animate={{ x: ['-30%', '620%'] }}
            transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
        <div className="bg-[#292344] text-[#EAE4FF] text-center py-1.5 px-4 flex flex-wrap items-center justify-center gap-3">
          <p className="text-2xs font-medium tracking-wide">
            Demonstration prototype — rule-based triage &amp; care coordination with human oversight. Not for clinical diagnosis.
          </p>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                isOnline ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/25 text-amber-200'
              }`}
            >
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span>{isOnline ? t('Online', 'ऑनलाइन') : t('Offline', 'ऑफ़लाइन')}</span>
            </span>
            {pendingCount > 0 && (
              <Link
                to="/asha/sync"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FF796D]/25 text-[#FFD5CF] hover:bg-[#FF796D]/40"
              >
                <RefreshCw className="w-2.5 h-2.5" />
                <span>{pendingCount} {t('pending sync', 'सिंक बाकी')}</span>
              </Link>
            )}
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-white hover:bg-white/20 transition-colors"
              aria-label="Toggle language"
            >
              <Languages className="w-3 h-3" />
              <span>{lang === 'en' ? 'EN / हिंदी' : 'हिंदी / EN'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Left Sidebar */}
        <aside className="hidden md:flex flex-col w-64 bg-surface border-r border-[#E6DFEE] shrink-0">
          <div className="h-16 flex items-center px-5 border-b border-[#E6DFEE] justify-between">
            <Link to="/" aria-label="RESPONDA Home">
              <RespondaLogo size="sm" />
            </Link>
            <span className="text-[10px] uppercase px-2.5 py-0.5 font-bold rounded-full bg-[#EAE4FF] text-[#292344] border border-[#8065E8]/25">
              {role}
            </span>
          </div>

          <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-[#292344] text-white shadow-card'
                        : 'text-[#55536B] hover:bg-[#EAE4FF]/60 hover:text-[#292344]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.name}</span>
                </NavLink>
              )
            })}
          </nav>

          {role === 'patient' && (
            <div className="p-4 border-t border-[#E6DFEE] bg-emergency/5 m-3 rounded-[16px]">
              <Link to="/emergency" className="flex items-center gap-2 text-emergency mb-1 hover:underline">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold">Need urgent help?</span>
              </Link>
              <p className="text-2xs text-[#55536B] mb-2.5">
                Instant emergency guidance works offline without AI.
              </p>
              <div className="flex flex-col gap-1.5">
                <Link
                  to="/emergency"
                  className="inline-flex w-full items-center justify-center py-2 px-3 bg-surface border border-emergency text-emergency text-2xs font-bold rounded-full hover:bg-emergency/10 transition-colors"
                >
                  Emergency Guidance
                </Link>
                <a
                  href="tel:112"
                  className="inline-flex w-full items-center justify-center py-2 px-3 bg-emergency text-white text-2xs font-bold rounded-full hover:bg-red-700 transition-colors"
                >
                  Call 112
                </a>
              </div>
            </div>
          )}

          <div className="p-4 border-t border-[#E6DFEE] flex flex-col gap-2">
            {user && (
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#FFE1D4] flex items-center justify-center text-[#292344] text-xs font-bold shrink-0">
                  {user.display_name.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-2xs font-semibold text-[#292344] truncate">{user.display_name}</p>
                  <p className="text-[11px] text-[#7E7B94] truncate">{user.email}</p>
                </div>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-2xs font-medium text-[#55536B] hover:text-emergency transition-colors pt-1"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Log out</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 bg-surface border-b border-[#E6DFEE] flex md:hidden items-center justify-between px-4">
            <Link to="/" aria-label="RESPONDA Home">
              <RespondaLogo size="sm" />
            </Link>

            <div className="flex items-center gap-2">
              <a
                href="tel:112"
                className="px-2.5 py-1 text-2xs font-bold bg-emergency text-white rounded-full flex items-center gap-1"
                aria-label="Emergency Call 112"
              >
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                112
              </a>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                aria-label="Toggle navigation drawer"
              >
                {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </Button>
            </div>
          </header>

          <AnimatePresence>
            {sidebarOpen && (
              <motion.div
                initial={{ opacity: 0, x: -100 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -100 }}
                transition={{ duration: 0.2 }}
                className="md:hidden fixed inset-0 z-40 bg-surface flex flex-col p-6 top-24"
              >
                <div className="space-y-2 mb-6">
                  {navItems.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.name}
                        to={item.href}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center justify-between p-3 rounded-[12px] text-sm font-semibold ${
                            isActive ? 'bg-[#292344] text-white' : 'text-[#292344] hover:bg-[#EAE4FF]'
                          }`
                        }
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                          <span>{item.name}</span>
                        </div>
                        <ChevronRight className="w-4 h-4 opacity-70" aria-hidden="true" />
                      </NavLink>
                    )
                  })}
                </div>
                <div className="mt-auto pt-4 border-t border-[#E6DFEE]">
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 text-xs text-emergency font-semibold"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Log out</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <main className="flex-1 overflow-y-auto flex flex-col pb-16 md:pb-0">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="max-w-6xl w-full mx-auto p-4 sm:p-6 flex-1"
            >
              {children}
            </motion.div>
            <SiteFooter compact />
          </main>

          {/* Mobile Bottom Tab Bar */}
          <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-surface border-t border-[#E6DFEE] flex items-center justify-around px-2 z-30" aria-label="Mobile Navigation">
            {navItems.slice(0, 4).map((item) => {
              const Icon = item.icon
              const isActive = location.pathname === item.href
              return (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={`flex flex-col items-center justify-center flex-1 h-full py-1 text-2xs font-semibold ${
                    isActive ? 'text-[#8065E8]' : 'text-[#7E7B94] hover:text-[#292344]'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-1" aria-hidden="true" />
                  <span className="truncate max-w-[68px]">{item.name}</span>
                </NavLink>
              )
            })}
          </nav>
        </div>
      </div>
    </div>
  )
}
