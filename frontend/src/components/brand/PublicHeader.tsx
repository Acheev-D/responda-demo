import { Link, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { AlertTriangle, LogIn } from 'lucide-react'
import { RespondaLogo } from '@/components/brand/RespondaLogo'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthContext'

export function PublicHeader() {
  const { user } = useAuth()
  const location = useLocation()
  const isHome = location.pathname === '/'

  return (
    <header className="sticky top-0 z-40 bg-[#FFF4E9]/95 backdrop-blur-md border-b border-[#E8DDD4]">
      <div className="relative h-1 w-full bg-[#EAE6FD] overflow-hidden" aria-hidden="true">
        <motion.div
          className="h-full w-48 bg-gradient-to-r from-[#FF796D] via-[#7765E8] to-[#A8D8F0]"
          animate={{ x: ['-30%', '620%'] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link to="/" aria-label="RESPONDA Home">
          <RespondaLogo size="md" />
        </Link>

        <nav className="hidden lg:flex items-center gap-4 text-xs font-medium text-[#524D6E]" aria-label="Public Navigation">
          <Link to="/" className={`hover:text-[#25213F] transition-colors flex items-center ${isHome ? 'text-[#7765E8] font-semibold' : ''}`}>
            Home
          </Link>
          <a href={isHome ? '#challenge' : '/#challenge'} className="hover:text-[#25213F] transition-colors flex items-center">
            Our Story
          </a>
          <a href={isHome ? '#how-it-works' : '/#how-it-works'} className="hover:text-[#25213F] transition-colors flex items-center">
            How It Works
          </a>
          <Link
            to="/architecture"
            className={`hover:text-[#25213F] transition-colors flex items-center ${
              location.pathname === '/architecture' ? 'text-[#7765E8] font-semibold' : ''
            }`}
          >
            Architecture
          </Link>
          <Link
            to="/about"
            className={`hover:text-[#25213F] transition-colors flex items-center ${
              location.pathname === '/about' ? 'text-[#7765E8] font-semibold' : ''
            }`}
          >
            About Us
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link to="/emergency">
            <Button variant="destructive" size="sm" className="font-semibold">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Emergency</span>
              <span className="sm:hidden">112</span>
            </Button>
          </Link>

          {user ? (
            <Link to={user.role === 'clinician' ? '/doctor/overview' : '/patient/overview'}>
              <Button variant="default" size="sm">Dashboard</Button>
            </Link>
          ) : (
            <>
              <Link to="/login">
                <Button variant="outline" size="sm">
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Login</span>
                </Button>
              </Link>
              <Link to="/register" className="hidden sm:inline-flex">
                <Button variant="coral" size="sm">Get Started</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
