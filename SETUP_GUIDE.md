# ResolveX · Setup Guide
**Every Campus Issue. Tracked. Owned. Resolved.**

## 1. Offline Campus Intelligence Architecture

ResolveX runs on the **ResolveX Campus Intelligence Engine** (`lib/intelligence/knowledge-base.ts` and `lib/intelligence/engine.ts`). It requires **zero external AI API keys** (no Gemini, Groq, or OpenAI calls) and operates deterministically across:

- 20 structured campus incident scenarios + contextual Unknown Complaint routing
- Bilingual English / Hindi / Hinglish voice & text intake with non-repeating conversation memory
- Automated Complaint Drafts (Title, Summary, Category, Department, Priority, Risk Score, ETA, Recommended Action)
- Optional Image Upload Intake Assessment & Report Export (`lib/intelligence/image-assessment.ts`)
- Campus Health Score (0–100), Staff Work Recommendations, and Admin Executive Briefings

---

## 2. Connecting Supabase (Live PostgreSQL Database)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase project, paste the full contents of `supabase/schema.sql`, and click **Run** to create all tables:
   - `users`, `departments`, `staff`, `complaint_categories`, `complaints`, `complaint_updates`, `notifications`, `feedback`, `escalations`, `voice_sessions`
3. Add your Project URL and keys from **Project Settings -> API** into `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

4. Start the app (`npm run dev` or `npm run build && npm run start`). Visit `/student`, `/staff`, or `/admin` and run `supabase/seed.sql` or **Initialize Campus Records** to populate initial campus data.
