'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Menu, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useHomeMotion } from '@/components/home/motion-provider'

const navLinks = [
  { label: 'How it works', href: '#how-it-works' },
  { label: 'AI capabilities', href: '#ai-capabilities' },
  { label: 'Track issue', href: '#track' },
] as const

export function HomeNavbar() {
  const { reducedMotion, scrollTo } = useHomeMotion()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  function handleNavClick(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
    e.preventDefault()
    setMobileOpen(false)
    scrollTo(href)
  }

  return (
    <motion.header
      initial={reducedMotion ? false : { y: -18, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled
          ? 'border-b border-[#303C32]/90 bg-[#111714]/82 backdrop-blur-md shadow-[0_12px_36px_-18px_rgba(0,0,0,0.7)]'
          : 'border-b border-transparent bg-gradient-to-b from-[#0A100D]/80 to-transparent',
      )}
    >
      <div className="mx-auto flex h-[72px] w-full max-w-[1380px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link
          href="/"
          aria-label="ResolveX Home"
          onClick={(e) => {
            if (window.location.pathname === '/') {
              e.preventDefault()
              scrollTo(0)
            }
          }}
          className="group inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D5F64A]"
        >
          <span className="text-[1.2rem] font-extrabold leading-none tracking-[-0.04em] text-[#F5F5ED] sm:text-[1.35rem] lg:text-[1.5rem]">
            Resolve<span className="text-[#D5F64A]">X</span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleNavClick(e, item.href)}
              className="group relative py-1 text-[13px] font-medium text-[#F5F5ED]/85 transition-colors hover:text-[#F5F5ED] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D5F64A]"
            >
              {item.label}
              <span
                aria-hidden
                className="absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left scale-x-0 bg-[#D5F64A] transition-transform duration-300 group-hover:scale-x-100"
              />
            </a>
          ))}

          <div className="flex items-center gap-3 pl-2">
            <Link
              href="/register"
              className="text-[13px] font-medium text-[#A3ACA5] transition-colors hover:text-[#F5F5ED] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D5F64A]"
            >
              Register
            </Link>
            <Link
              href="/login"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#303C32] bg-[#19211C]/65 px-4 text-[13px] font-semibold text-[#F5F5ED] transition-all duration-200 hover:border-[#D5F64A] hover:bg-[#D5F64A] hover:text-[#111714] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
            >
              Sign in
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </nav>

        {/* Mobile menu trigger */}
        <div className="flex items-center gap-2.5 md:hidden">
          <Link
            href="/login"
            className="inline-flex h-8 items-center rounded-full border border-[#303C32] bg-[#19211C]/80 px-3.5 text-xs font-semibold text-[#F5F5ED] hover:border-[#D5F64A]"
          >
            Sign in
          </Link>
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((v) => !v)}
            className="flex size-9 items-center justify-center rounded-full border border-[#303C32] bg-[#19211C]/85 text-[#F5F5ED] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
          >
            {mobileOpen ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
          </button>
        </div>
      </div>

      {/* Animated Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="border-t border-[#303C32] bg-[#111714]/95 px-6 py-5 backdrop-blur-lg md:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-3">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  className="flex items-center justify-between rounded-xl border border-[#303C32]/60 bg-[#19211C]/70 px-4 py-3 text-sm font-medium text-[#F5F5ED]"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="size-4 text-[#D5F64A]" aria-hidden />
                </a>
              ))}
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-11 items-center justify-center rounded-xl border border-[#303C32] bg-[#19211C] text-xs font-semibold text-[#F5F5ED]"
                >
                  Register
                </Link>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-11 items-center justify-center rounded-xl bg-[#D5F64A] text-xs font-bold text-[#111714]"
                >
                  Sign in
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  )
}
