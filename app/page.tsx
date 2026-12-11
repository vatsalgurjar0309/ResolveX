import { HomeMotionProvider } from '@/components/home/motion-provider'
import { HomeNavbar } from '@/components/home/home-navbar'
import { HeroSection } from '@/components/home/hero-section'
import { LifecycleStorySection } from '@/components/home/lifecycle-story-section'
import { LocationVerificationSection } from '@/components/home/location-verification-section'
import { EvidenceAnalyzerSection } from '@/components/home/evidence-analyzer-section'
import { VoiceAssistantSection } from '@/components/home/voice-assistant-section'
import { AiRoutingSection } from '@/components/home/ai-routing-section'
import { TrackerAndEscalationSection } from '@/components/home/tracker-and-escalation-section'
import { FinalCtaAndFooter } from '@/components/home/final-cta-and-footer'

export default function HomePage() {
  return (
    <div className="resolvex-home-root flex min-h-dvh flex-col overflow-x-clip bg-[#111714] text-[#F5F5ED]">
      <HomeMotionProvider>
        <HomeNavbar />
        <main className="flex-1">
          <HeroSection />
          <LifecycleStorySection />
          <LocationVerificationSection />
          <EvidenceAnalyzerSection />
          <VoiceAssistantSection />
          <AiRoutingSection />
          <TrackerAndEscalationSection />
          <FinalCtaAndFooter />
        </main>
      </HomeMotionProvider>
    </div>
  )
}
