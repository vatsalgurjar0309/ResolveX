import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { CampusProvider } from '@/lib/store'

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
    <html lang="en" className="bg-background">
      <body className="min-h-dvh antialiased selection:bg-accent/20 selection:text-foreground">
        <CampusProvider>{children}</CampusProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
