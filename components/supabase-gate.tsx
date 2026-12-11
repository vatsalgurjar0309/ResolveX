'use client'

import { useState } from 'react'
import { Database, Loader2, RefreshCw } from 'lucide-react'
import { useCampus } from '@/lib/store'
import { Card } from '@/components/cas-ui'

export function SupabaseGate({ children }: { children: React.ReactNode }) {
  const { loading, configured, missingEnv, schemaReady, schemaError, emptyDatabase, seedDatabase, refresh } = useCampus()
  const [seeding, setSeeding] = useState(false)
  const [seedErr, setSeedErr] = useState<string | null>(null)

  if (loading) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin text-copper" aria-hidden />
        <span>Loading live campus records from Supabase…</span>
      </div>
    )
  }

  if (!configured) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Card className="p-8 sm:p-10">
          <div className="flex items-center gap-2.5 text-xs font-semibold tracking-widest text-copper uppercase">
            <Database className="size-4" aria-hidden />
            Supabase Connection Required
          </div>
          <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight">
            Connect Your Supabase Project
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            All CampusResolve AI dashboards use live PostgreSQL records — no mock data is rendered. Add your Supabase
            credentials to <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-foreground">.env.local</code>{' '}
            and run <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs text-foreground">supabase/schema.sql</code>.
          </p>

          <div className="mt-6 rounded-xl bg-surface/70 p-5">
            <p className="text-xs font-semibold text-foreground">Missing environment variables:</p>
            <ul className="mt-2 flex flex-col gap-1 font-mono text-xs text-copper">
              {missingEnv.map((v) => (
                <li key={v}>• {v}</li>
              ))}
            </ul>
            <pre className="mt-4 overflow-x-auto rounded-lg bg-primary p-4 font-mono text-xs leading-relaxed text-primary-foreground">
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key`}
            </pre>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => refresh()}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <RefreshCw className="size-3.5" aria-hidden />
              Re-check Connection
            </button>
          </div>
        </Card>
      </div>
    )
  }

  if (!schemaReady) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Card className="p-8 sm:p-10">
          <div className="flex items-center gap-2.5 text-xs font-semibold tracking-widest text-copper uppercase">
            <Database className="size-4" aria-hidden />
            Schema Setup Pending
          </div>
          <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight">
            Create Campus Tables in Supabase
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Supabase is connected, but the required tables (<code className="font-mono text-xs">users</code>,{' '}
            <code className="font-mono text-xs">complaints</code>, <code className="font-mono text-xs">departments</code>,{' '}
            <code className="font-mono text-xs">staff</code>, <code className="font-mono text-xs">notifications</code>,{' '}
            <code className="font-mono text-xs">complaint_updates</code>, <code className="font-mono text-xs">feedback</code>,{' '}
            <code className="font-mono text-xs">escalations</code>) were not found yet.
          </p>
          {schemaError && (
            <p className="mt-3 rounded-lg bg-danger-soft px-4 py-2.5 font-mono text-xs text-danger">{schemaError}</p>
          )}
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Open your Supabase Dashboard → <strong>SQL Editor</strong> → paste and run{' '}
            <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-foreground">supabase/schema.sql</code>, then click Re-check.
          </p>
          <button
            type="button"
            onClick={() => refresh()}
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <RefreshCw className="size-3.5" aria-hidden />
            Re-check Schema
          </button>
        </Card>
      </div>
    )
  }

  if (emptyDatabase) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Card className="p-8 sm:p-10">
          <div className="flex items-center gap-2.5 text-xs font-semibold tracking-widest text-copper uppercase">
            <Database className="size-4" aria-hidden />
            Database Ready
          </div>
          <h2 className="mt-3 font-serif text-3xl font-semibold tracking-tight">
            Initialize Acropolis Campus Records
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Your Supabase tables are live and empty. Populate initial departments, staff members, demo accounts, and campus
            records into PostgreSQL with one click, or start submitting fresh complaints directly.
          </p>
          {seedErr && <p className="mt-3 rounded-lg bg-danger-soft px-4 py-2.5 text-xs text-danger">{seedErr}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={seeding}
              onClick={async () => {
                setSeeding(true)
                setSeedErr(null)
                const res = await seedDatabase()
                if (!res.ok) setSeedErr(res.error ?? 'Failed to initialize records.')
                setSeeding(false)
              }}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {seeding && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
              {seeding ? 'Populating Supabase…' : 'Initialize Campus Records in Supabase'}
            </button>
          </div>
        </Card>
      </div>
    )
  }

  return <>{children}</>
}
