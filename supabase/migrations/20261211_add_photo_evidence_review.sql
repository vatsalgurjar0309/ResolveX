-- Migration: Add server-verified photo evidence review storage on complaints
-- Run against existing Supabase databases via SQL Editor or `supabase db push`.

ALTER TABLE IF EXISTS public.complaints
  ADD COLUMN IF NOT EXISTS photo_evidence_review JSONB;
