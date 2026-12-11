import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export function getSupabaseEnvStatus() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || ''
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || ''
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || ''
  const missing: string[] = []
  if (!url) missing.push('NEXT_PUBLIC_SUPABASE_URL')
  if (!anonKey && !serviceKey) missing.push('NEXT_PUBLIC_SUPABASE_ANON_KEY')
  return {
    configured: missing.length === 0,
    missing,
    url,
    key: serviceKey || anonKey,
  }
}

export function getSupabaseServer(): SupabaseClient | null {
  const { configured, url, key } = getSupabaseEnvStatus()
  if (!configured) return null
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}
