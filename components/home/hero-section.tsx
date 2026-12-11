'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { useHomeMotion } from '@/components/home/motion-provider'

gsap.registerPlugin(ScrollTrigger)

export function HeroSection() {
  const { reducedMotion, scrollTo } = useHomeMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const imageWrapRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const line1Ref = useRef<HTMLSpanElement>(null)
  const line2Ref = useRef<HTMLSpanElement>(null)
  const subRef = useRef<HTMLParagraphElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const scrollHintRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section || reducedMotion) return

    const ctx = gsap.context(() => {
      // Mask reveal for headline lines & staggered intro
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.fromTo(
        line1Ref.current,
        { yPercent: 110, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.9 },
      )
        .fromTo(
          line2Ref.current,
          { yPercent: 110, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.9 },
          '-=0.72',
        )
        .fromTo(
          subRef.current,
          { y: 22, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7 },
          '-=0.55',
        )
        .fromTo(
          actionsRef.current,
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65 },
          '-=0.45',
        )
        .fromTo(
          scrollHintRef.current,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6 },
          '-=0.35',
        )

      // Gentle parallax + scale on hero photo as user scrolls toward Section 2
      if (imageWrapRef.current) {
        gsap.fromTo(
          imageWrapRef.current,
          { scale: 1, yPercent: 0, opacity: 1 },
          {
            scale: 1.09,
            yPercent: 8,
            opacity: 0.42,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top top',
              end: 'bottom top',
              scrub: true,
            },
          },
        )
      }

      if (contentRef.current) {
        gsap.to(contentRef.current, {
          yPercent: -10,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        })
      }
    }, section)

    return () => ctx.revert()
  }, [reducedMotion])

  return (
    <section
      id="top"
      ref={sectionRef}
      aria-labelledby="hero-heading"
      className="relative flex min-h-[100dvh] w-full items-center overflow-hidden bg-[#111714] pt-[72px]"
    >
      {/* Golden-hour Campus Photo Background with Smooth Charcoal Fade */}
      <div ref={imageWrapRef} className="pointer-events-none absolute inset-0 will-change-transform">
        <Image
          src="/images/home/hero-campus.jpg"
          alt="Students walking across the golden-hour courtyard of Acropolis Institute campus"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center sm:object-[68%_center]"
        />
        {/* Left & top charcoal integration */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(90deg,#111714_0%,rgba(17,23,20,0.93)_34%,rgba(17,23,20,0.62)_62%,rgba(17,23,20,0.22)_100%)]"
        />
        {/* Bottom charcoal blend into Section 2 */}
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#111714] via-[#111714]/75 to-transparent"
        />
      </div>

      {/* Main Content */}
      <div
        ref={contentRef}
        className="relative z-10 mx-auto flex w-full max-w-[1380px] flex-col items-start px-5 py-16 sm:px-8 sm:py-24 lg:px-12"
      >
        <h1
          id="hero-heading"
          className="font-extrabold tracking-[-0.045em] text-[#F5F5ED] select-none"
          style={{
            fontSize: 'clamp(3.35rem, 9.2vw, 8.75rem)',
            lineHeight: 0.94,
          }}
        >
          <span className="block overflow-hidden pb-1">
            <span ref={line1Ref} className="block">
              Campus.
            </span>
          </span>
          <span className="block overflow-hidden pb-2 text-[#D5F64A]">
            <span ref={line2Ref} className="block">
              Sorted.
            </span>
          </span>
        </h1>

        <p
          ref={subRef}
          className="mt-6 max-w-md text-base leading-relaxed text-[#A3ACA5] sm:text-lg"
        >
          Report campus issues and get them resolved, faster.
        </p>

        <div ref={actionsRef} className="mt-8 flex flex-wrap items-center gap-3.5">
          <Link
            href="/student?new=1"
            className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-[#D5F64A] px-7 text-sm font-bold text-[#111714] shadow-[0_14px_38px_-14px_rgba(213,246,74,0.65)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#e1fb6f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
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
            className="inline-flex h-12 items-center gap-2 rounded-full border border-[#303C32] bg-[#19211C]/75 px-6 text-sm font-semibold text-[#F5F5ED] backdrop-blur-sm transition-all duration-200 hover:border-[#F5F5ED]/45 hover:bg-[#19211C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
          >
            Track an issue
          </a>
        </div>
      </div>

      {/* Subtle Scroll Indicator */}
      <button
        ref={scrollHintRef}
        type="button"
        onClick={() => scrollTo('#how-it-works')}
        aria-label="Scroll to see how ResolveX works"
        className="group absolute bottom-7 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-[#303C32]/80 bg-[#19211C]/70 px-3.5 py-1.5 text-[11px] font-medium tracking-wider text-[#A3ACA5] uppercase backdrop-blur-sm transition-colors hover:border-[#D5F64A]/60 hover:text-[#F5F5ED] sm:inline-flex"
      >
        <span>Scroll</span>
        <ArrowDown className="size-3.5 text-[#D5F64A] transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden />
      </button>
    </section>
  )
}
