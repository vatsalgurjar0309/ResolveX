'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight, ArrowUp } from 'lucide-react'
import { useHomeMotion } from '@/components/home/motion-provider'

gsap.registerPlugin(ScrollTrigger)

export function FinalCtaAndFooter() {
  const { reducedMotion, scrollTo } = useHomeMotion()
  const ctaRef = useRef<HTMLElement>(null)
  const ctaImgRef = useRef<HTMLDivElement>(null)
  const ctaHeadlineRef = useRef<HTMLHeadingElement>(null)
  const wordmarkRef = useRef<HTMLDivElement>(null)
  const colsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (reducedMotion) return
    const ctx = gsap.context(() => {
      if (ctaRef.current) {
        gsap.fromTo(
          ctaImgRef.current,
          { scale: 1.09 },
          {
            scale: 1,
            ease: 'none',
            scrollTrigger: { trigger: ctaRef.current, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        )
        gsap.fromTo(
          ctaHeadlineRef.current,
          { y: 36, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.75,
            ease: 'power3.out',
            scrollTrigger: { trigger: ctaRef.current, start: 'top 68%', once: true },
          },
        )
      }

      if (wordmarkRef.current) {
        gsap.fromTo(
          wordmarkRef.current,
          { y: 40, opacity: 0.15 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            ease: 'power3.out',
            scrollTrigger: { trigger: wordmarkRef.current, start: 'top 88%', once: true },
          },
        )
      }

      if (colsRef.current) {
        gsap.fromTo(
          colsRef.current.children,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            stagger: 0.1,
            duration: 0.55,
            ease: 'power2.out',
            scrollTrigger: { trigger: colsRef.current, start: 'top 90%', once: true },
          },
        )
      }
    })
    return () => ctx.revert()
  }, [reducedMotion])

  return (
    <>
      {/* SECTION 9: FINAL CINEMATIC CTA */}
      <section
        ref={ctaRef}
        aria-labelledby="final-cta-heading"
        className="relative flex min-h-[72dvh] w-full items-center overflow-hidden bg-[#0A100D] py-24 sm:py-32"
      >
        <div ref={ctaImgRef} className="pointer-events-none absolute inset-0 will-change-transform">
          <Image
            src="/images/home/cta-campus.jpg"
            alt="Students relaxing and talking on sunlit steps at Acropolis Institute campus"
            fill
            sizes="100vw"
            className="object-cover object-center opacity-75"
          />
          <div
            aria-hidden
            className="absolute inset-0 bg-[linear-gradient(90deg,#0A100D_0%,rgba(10,16,13,0.9)_38%,rgba(10,16,13,0.42)_72%,rgba(10,16,13,0.55)_100%)]"
          />
          <div aria-hidden className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#111714] to-transparent" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#0A100D] to-transparent" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[1380px] px-5 sm:px-8 lg:px-12">
          <h2
            ref={ctaHeadlineRef}
            id="final-cta-heading"
            className="font-extrabold tracking-[-0.045em] text-[#D5F64A]"
            style={{ fontSize: 'clamp(3rem, 7.8vw, 6.75rem)', lineHeight: 0.94 }}
          >
            Let&apos;s fix
            <span className="block">campus.</span>
          </h2>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/student?new=1"
              className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-[#D5F64A] px-7 text-sm font-bold text-[#111714] shadow-[0_14px_40px_-10px_rgba(213,246,74,0.6)] transition-all duration-300 hover:scale-[1.03] hover:shadow-[0_18px_48px_-8px_rgba(213,246,74,0.8)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
            >
              <span>Report an issue</span>
              <ArrowRight
                className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden
              />
            </Link>

            <a
              href="#track"
              onClick={(e) => {
                e.preventDefault()
                scrollTo('#track')
              }}
              className="inline-flex h-12 items-center rounded-full border border-[#303C32] bg-[#19211C]/80 px-6 text-sm font-semibold text-[#F5F5ED] backdrop-blur-sm transition-colors hover:border-[#D5F64A]/60"
            >
              Track an issue
            </a>
          </div>
        </div>
      </section>

      {/* SECTION 10: EDITORIAL FOOTER */}
      <footer className="overflow-hidden border-t border-[#303C32]/70 bg-[#0A100D] pt-14 pb-24 text-[#F5F5ED] sm:pt-20 sm:pb-14">
        <div className="mx-auto w-full max-w-[1380px] px-5 sm:px-8 lg:px-12">
          {/* Oversized Responsive Wordmark */}
          <div ref={wordmarkRef} className="select-none">
            <p
              className="w-full font-extrabold tracking-[-0.055em] text-[#F5F5ED]"
              style={{ fontSize: 'clamp(3.1rem, 16.5vw, 13.75rem)', lineHeight: 0.88 }}
            >
              Resolve<span className="text-[#D5F64A]">X</span>
            </p>
          </div>

          <hr className="my-10 border-[#303C32]/80 sm:my-12" />

          {/* Navigation Columns + Back-to-top */}
          <div className="flex flex-col justify-between gap-10 lg:flex-row lg:items-start">
            <div ref={colsRef} className="grid flex-1 gap-8 sm:grid-cols-3">
              <div>
                <h3 className="text-xs font-bold tracking-wider text-[#F5F5ED] uppercase">Platform</h3>
                <ul className="mt-4 flex flex-col gap-2.5 text-sm text-[#A3ACA5]">
                  <li>
                    <a
                      href="#how-it-works"
                      onClick={(e) => {
                        e.preventDefault()
                        scrollTo('#how-it-works')
                      }}
                      className="transition-colors hover:text-[#D5F64A]"
                    >
                      How it works
                    </a>
                  </li>
                  <li>
                    <Link href="/student?new=1" className="transition-colors hover:text-[#D5F64A]">
                      Report an issue
                    </Link>
                  </li>
                  <li>
                    <a
                      href="#track"
                      onClick={(e) => {
                        e.preventDefault()
                        scrollTo('#track')
                      }}
                      className="transition-colors hover:text-[#D5F64A]"
                    >
                      Track an issue
                    </a>
                  </li>
                  <li>
                    <a
                      href="#ai-capabilities"
                      onClick={(e) => {
                        e.preventDefault()
                        scrollTo('#ai-capabilities')
                      }}
                      className="transition-colors hover:text-[#D5F64A]"
                    >
                      AI capabilities
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold tracking-wider text-[#F5F5ED] uppercase">Portals</h3>
                <ul className="mt-4 flex flex-col gap-2.5 text-sm text-[#A3ACA5]">
                  <li>
                    <Link href="/student" className="transition-colors hover:text-[#D5F64A]">
                      Student portal
                    </Link>
                  </li>
                  <li>
                    <Link href="/staff" className="transition-colors hover:text-[#D5F64A]">
                      Staff portal
                    </Link>
                  </li>
                  <li>
                    <Link href="/admin" className="transition-colors hover:text-[#D5F64A]">
                      Admin portal
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold tracking-wider text-[#F5F5ED] uppercase">Support</h3>
                <ul className="mt-4 flex flex-col gap-2.5 text-sm text-[#A3ACA5]">
                  <li>
                    <Link href="/login" className="transition-colors hover:text-[#D5F64A]">
                      Portal sign in
                    </Link>
                  </li>
                  <li>
                    <Link href="/register" className="transition-colors hover:text-[#D5F64A]">
                      Student registration
                    </Link>
                  </li>
                  <li>
                    <a
                      href="#accountability"
                      onClick={(e) => {
                        e.preventDefault()
                        scrollTo('#accountability')
                      }}
                      className="transition-colors hover:text-[#D5F64A]"
                    >
                      Escalation &amp; SLA policy
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            <div className="flex items-center gap-3 self-start lg:self-end">
              <button
                type="button"
                aria-label="Back to top"
                onClick={() => scrollTo(0)}
                className="group inline-flex size-11 items-center justify-center rounded-full border border-[#303C32] bg-[#19211C] text-[#D5F64A] transition-all duration-300 hover:-translate-y-1 hover:border-[#D5F64A] hover:bg-[#D5F64A] hover:text-[#111714] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
              >
                <ArrowUp className="size-4 transition-transform group-hover:-translate-y-0.5" aria-hidden />
              </button>
            </div>
          </div>

          <hr className="my-8 border-[#303C32]/60" />

          <div className="flex flex-col items-start justify-between gap-2 text-xs text-[#A3ACA5] sm:flex-row sm:items-center sm:pr-40">
            <p>© {new Date().getFullYear()} ResolveX · Acropolis Institute of Technology. All rights reserved.</p>
            <p>Resolve campus issues, together.</p>
          </div>
        </div>
      </footer>
    </>
  )
}
