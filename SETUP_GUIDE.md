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
3. Add your Project URL, keys, and session secret into `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
AUTH_SESSION_SECRET=replace-with-long-random-private-secret
```

> **Security note**: `SUPABASE_SERVICE_ROLE_KEY` and `AUTH_SESSION_SECRET` are strictly server-only secrets. Direct browser writes to `complaints`, `complaint_updates`, and `notifications` are disabled via Row Level Security (`supabase/migrations/20261211_close_direct_writes_rls.sql`). In production, `AUTH_SESSION_SECRET` is required for signing student, staff, and admin sessions.

4. Configure **Campus Geofence Verification** (required for student reporting & complaint reopening):

```env
CAMPUS_LATITUDE=YOUR_CAMPUS_LATITUDE
CAMPUS_LONGITUDE=YOUR_CAMPUS_LONGITUDE
CAMPUS_RADIUS_METERS=2500
CAMPUS_MAX_ACCURACY_METERS=150
CAMPUS_MAX_SAMPLE_AGE_SECONDS=120
```

- `CAMPUS_LATITUDE` / `CAMPUS_LONGITUDE`: Center coordinates of your campus (decimal degrees).
- `CAMPUS_RADIUS_METERS`: Allowed campus radius in meters (`> 0`). Submissions are allowed only when the reading plus its GPS accuracy circle fit inside this radius.
- `CAMPUS_MAX_ACCURACY_METERS`: Maximum acceptable GPS accuracy radius in meters (`> 0`).
- `CAMPUS_MAX_SAMPLE_AGE_SECONDS`: Maximum age of a location fix in seconds (`> 0`).

If any geofence variable is missing or invalid, the student location check and submission endpoints block submissions with a clear service configuration error.

5. Start the app (`npm run dev` or `npm run build && npm run start`). Visit `/student`, `/staff`, or `/admin` and run `supabase/seed.sql` or **Initialize Campus Records** to populate initial campus data.

### Automated Email Notifications (Nodemailer)

Add these server environment variables to `.env.local` (or your deployment environment) to enable automated staff assignment and student resolution emails:

```bash
SMTP_EMAIL=your-sender@gmail.com
SMTP_APP_PASSWORD=your-16-char-app-password
NEXT_PUBLIC_APP_URL=https://your-deployed-domain.com

# Optional overrides for a local SMTP test capture server (e.g. Mailpit / custom SMTP):
# SMTP_HOST=127.0.0.1
# SMTP_PORT=1025
```

- `SMTP_EMAIL` & `SMTP_APP_PASSWORD`: Sender credentials for Gmail SMTP (`smtp.gmail.com:465`).
- `NEXT_PUBLIC_APP_URL`: Public base URL used for **Open staff dashboard** (`/staff?ticket=...`) and **Review resolution** (`/student?ticket=...#feedback`) links in emails.
- `SMTP_HOST` & `SMTP_PORT`: Optional overrides when routing mail to a local SMTP capture server or custom relay.
