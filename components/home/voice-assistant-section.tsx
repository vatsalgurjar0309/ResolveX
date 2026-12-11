'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Mic } from 'lucide-react'
import { useHomeMotion } from '@/components/home/motion-provider'

gsap.registerPlugin(ScrollTrigger)

const WAVE_HEIGHTS = [
  16, 22, 34, 28, 48, 66, 42, 78, 94, 58, 86, 100, 72, 92, 64, 84, 52, 74, 44, 62, 38, 50, 30, 40, 24, 32, 18, 22, 14,
]

const TRANSCRIPT_WORDS = ['“There’s', 'a', 'water', 'leak', 'near', 'the', 'library.”']

export function VoiceAssistantSection() {
  const { reducedMotion } = useHomeMotion()
  const sectionRef = useRef<HTMLElement>(null)
  const photoRef = useRef<HTMLDivElement>(null)
  const barsWrapRef = useRef<HTMLDivElement>(null)
  const wordsWrapRef = useRef<HTMLParagraphElement>(null)
  const btnRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const section = sectionRef.current
    if (!section || reducedMotion) return

    const ctx = gsap.context(() => {
      const barNodes = barsWrapRef.current?.querySelectorAll<HTMLElement>('[data-wave-bar]') ?? []
      const wordNodes = wordsWrapRef.current?.querySelectorAll<HTMLElement>('[data-word]') ?? []

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 66%',
          once: true,
        },
      })

      tl.fromTo(
        photoRef.current,
        { clipPath: 'inset(0% 14% 0% 0%)', opacity: 0.35 },
        { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, duration: 0.85, ease: 'power3.out' },
      )
        .fromTo(
          barNodes,
          { scaleY: 0.15, opacity: 0 },
          {
            scaleY: 1,
            opacity: 1,
            stagger: { each: 0.02, from: 'center' },
            duration: 0.55,
            ease: 'power2.out',
          },
          '-=0.5',
        )
        .fromTo(
          wordNodes,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, stagger: 0.09, duration: 0.35, ease: 'power2.out' },
          '-=0.35',
        )
        .fromTo(
          btnRef.current,
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.45, ease: 'power2.out' },
          '-=0.15',
        )

      // Gentle ambient waveform pulse (subtle, GPU transform only)
      gsap.to(barNodes, {
        scaleY: () => gsap.utils.random(0.65, 1.15),
        duration: 0.9,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        stagger: { each: 0.06, from: 'random' },
      })
    }, section)

    return () => ctx.revert()
  }, [reducedMotion])

  return (
    <section
      ref={sectionRef}
      aria-labelledby="voice-heading"
      className="relative flex min-h-[72dvh] w-full items-center overflow-hidden bg-[#0A100D] py-20 sm:py-28"
    >
      {/* Left Student Portrait Blending into Charcoal */}
      <div
        ref={photoRef}
        className="pointer-events-none absolute inset-y-0 left-0 w-full lg:w-[58%]"
      >
        <Image
          src="/images/home/student-voice.jpg"
          alt="Student speaking naturally outdoors in golden-hour campus light"
          fill
          sizes="(max-width: 1024px) 100vw, 58vw"
          className="object-cover object-[28%_center] opacity-80 lg:opacity-95"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,16,13,0.18)_0%,rgba(10,16,13,0.72)_62%,#0A100D_100%)]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-[#0A100D] via-transparent to-[#0A100D]/80"
        />
      </div>

      {/* Right Content & Electric-Lime Waveform */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1380px] justify-end px-5 sm:px-8 lg:px-12">
        <div className="w-full max-w-xl rounded-3xl border border-[#303C32]/60 bg-[#111714]/75 p-7 backdrop-blur-md sm:p-10 lg:border-transparent lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <h2
            id="voice-heading"
            className="font-extrabold tracking-[-0.045em] text-[#F5F5ED]"
            style={{ fontSize: 'clamp(2.75rem, 6.5vw, 5.5rem)', lineHeight: 0.96 }}
          >
            Just say <span className="text-[#D5F64A] italic">it.</span>
          </h2>

          {/* Electric-Lime Symmetric Audio Waveform */}
          <div
            ref={barsWrapRef}
            aria-hidden
            className="mt-7 flex h-24 items-center gap-[5px] sm:gap-[6px]"
          >
            {WAVE_HEIGHTS.map((pct, i) => (
              <span
                key={i}
                data-wave-bar
                className="w-[3.5px] origin-center rounded-full bg-gradient-to-b from-[#D5F64A] via-[#D5F64A] to-[#65D98B]/60 shadow-[0_0_12px_rgba(213,246,74,0.3)] sm:w-1"
                style={{ height: `${Math.max(14, pct)}%` }}
              />
            ))}
          </div>

          <p
            ref={wordsWrapRef}
            className="mt-5 text-lg font-medium tracking-tight text-[#F5F5ED] sm:text-xl"
          >
            {TRANSCRIPT_WORDS.map((word, idx) => (
              <span key={idx} data-word className="mr-1.5 inline-block">
                {word}
              </span>
            ))}
          </p>

          <p className="mt-2 text-sm text-[#A3ACA5]">
            Speak in English or Hindi. ResolveX fills out the report draft as you speak.
          </p>

          <div className="mt-7">
            <Link
              ref={btnRef}
              href="/student?voice=1"
              className="group inline-flex h-12 items-center gap-2.5 rounded-full border border-[#303C32] bg-[#19211C] px-6 text-sm font-semibold text-[#F5F5ED] transition-all duration-300 hover:border-[#D5F64A] hover:bg-[#D5F64A] hover:text-[#111714] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D5F64A]"
            >
              <Mic
                className="size-4 text-[#D5F64A] transition-transform duration-300 group-hover:scale-110 group-hover:text-[#111714]"
                aria-hidden
              />
              <span>Talk to ResolveX</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
