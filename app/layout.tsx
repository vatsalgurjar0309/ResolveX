import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Manrope } from 'next/font/google'
import './globals.css'
import { CampusProvider } from '@/lib/store'
import { AskResolvexChatbot } from '@/components/student/ask-resolvex-chatbot'

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-manrope',
})

const geistSans = Geist({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-geist-sans',
})

const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-geist-mono',
})

export const metadata: Metadata = {
  title: 'CampusResolve AI · Acropolis Institute of Technology',
  description:
    'An AI-Powered Campus Accountability System that ensures every complaint is prioritized, assigned, tracked, resolved, and verified without getting lost in the process.',
  icons: {
    icon: [
      { url: '/icon-light-32x32.png', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark-32x32.png', media: '(prefers-color-scheme: dark)' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f7f3eb',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`bg-background ${manrope.variable} ${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh antialiased selection:bg-accent/20 selection:text-foreground">
        <CampusProvider>
          {children}
          <AskResolvexChatbot />
        </CampusProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
