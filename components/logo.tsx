import { cn } from '@/lib/utils'

export function Logo({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-[#f7f3eb]',
        className,
      )}
    >
      <svg viewBox="0 0 28 28" className="size-5" fill="none">
        {/* Laurel wreath arcs */}
        <path
          d="M7.5 20.5C4.8 18.2 3.5 14.8 4.2 11.2C4.6 9.1 5.8 7.3 7.4 6.1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="1.8 2.4"
        />
        <path
          d="M20.5 20.5C23.2 18.2 24.5 14.8 23.8 11.2C23.4 9.1 22.2 7.3 20.6 6.1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray="1.8 2.4"
        />
        {/* Open book */}
        <path
          d="M14 10.5C12.3 9.4 10.1 9 8.2 9.5V18.2C10.1 17.7 12.3 18.1 14 19.2C15.7 18.1 17.9 17.7 19.8 18.2V9.5C17.9 9 15.7 9.4 14 10.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M14 10.5V19.2" stroke="currentColor" strokeWidth="1.4" />
        {/* Spark / AI check accent */}
        <path d="M14 4.5L14.7 6.3L16.5 7L14.7 7.7L14 9.5L13.3 7.7L11.5 7L13.3 6.3L14 4.5Z" fill="#d4895c" />
      </svg>
    </span>
  )
}

export function BrandWordmark({ className, subtext = false }: { className?: string; subtext?: boolean }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <Logo />
      <span className="flex flex-col leading-none">
        <span className="font-serif text-base font-semibold tracking-tight sm:text-lg">
          CampusResolve <span className="text-[#d4895c]">AI</span>
        </span>
        {subtext && <span className="mt-0.5 text-[10px] tracking-widest uppercase opacity-70">Acropolis Institute</span>}
      </span>
    </span>
  )
}
