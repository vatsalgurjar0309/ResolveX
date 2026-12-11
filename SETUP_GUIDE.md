# CampusResolve AI · Supabase & Gemini API Setup Guide

## 1. Where to Place Your Gemini API Key

Your Gemini API key goes in `.env.local` in the root of this project (never commit `.env.local` to Git):

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-4-hydrogen
```

All AI capabilities in `lib/ai/gemini-service.ts` automatically read `process.env.GEMINI_API_KEY` on the server:
- `classifyComplaint()` — Classifies complaint into campus categories
- `predictPriority()` — Predicts urgency (`critical`, `high`, `medium`, `low`)
- `assignDepartment()` — Routes to Electrical, Plumbing, IT, Hostel, Administration, or Security
- `detectEmergency()` — Extracts emergency keywords (fire, sparks, electrocution, security threats)
- `estimateResolutionTime()` — Predicts realistic SLA & resolution window
- `analyzeComplaintFull()` — Unified structured analysis + bilingual Hindi/English support
- `generateExecutiveBrief()` — Generates the Admin / Principal AI Executive Brief
- `recommendStaffWork()` — Produces the Staff Command Center priority recommendation & fix plan

---

## 2. Connecting Supabase (Real Database Records)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase project and paste the full contents of `supabase/schema.sql`, then click **Run**. This creates all tables:
   - `users`
   - `departments`
   - `staff`
   - `complaint_categories`
   - `complaints`
   - `complaint_updates`
   - `notifications`
   - `feedback`
   - `escalations`
3. Copy your Project URL and keys from **Project Settings → API** into `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

4. Restart `npm run dev`. Visit `/student`, `/staff`, or `/admin` and click **Initialize Campus Records in Supabase** (which calls `POST /api/campus/seed`) or run `supabase/seed.sql` in SQL Editor to populate initial Acropolis campus records cleanly.
