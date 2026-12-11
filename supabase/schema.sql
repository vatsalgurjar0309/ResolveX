-- CampusResolve AI · Complete PostgreSQL Schema for Supabase
-- Run this script once in the Supabase SQL Editor before using the application.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users (Students, Staff, Admin / Principal)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'staff', 'admin')),
  roll_no TEXT,
  program TEXT,
  department_name TEXT,
  title TEXT,
  is_principal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Departments
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  head_name TEXT NOT NULL,
  head_email TEXT NOT NULL,
  default_sla_hours INTEGER NOT NULL DEFAULT 24,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Staff Roster
CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  department TEXT NOT NULL,
  designation TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  resolved_count INTEGER NOT NULL DEFAULT 0,
  avg_resolution_hours NUMERIC(6,2) NOT NULL DEFAULT 12.0,
  rating NUMERIC(3,2) NOT NULL DEFAULT 5.0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Supporting Category Configuration for System Monitoring
CREATE TABLE IF NOT EXISTS complaint_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  default_department TEXT NOT NULL,
  default_priority TEXT NOT NULL CHECK (default_priority IN ('critical', 'high', 'medium', 'low')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Complaints
CREATE TABLE IF NOT EXISTS complaints (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  building TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('submitted', 'under_review', 'assigned', 'in_progress', 'resolved')) DEFAULT 'submitted',
  priority TEXT NOT NULL CHECK (priority IN ('critical', 'high', 'medium', 'low')) DEFAULT 'medium',
  department_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  department TEXT NOT NULL,
  owner_id TEXT REFERENCES staff(id) ON DELETE SET NULL,
  owner_name TEXT NOT NULL,
  student_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  submitted_by TEXT NOT NULL,
  student_roll_no TEXT NOT NULL,
  sla_hours INTEGER NOT NULL DEFAULT 24,
  estimated_resolution_text TEXT NOT NULL DEFAULT '24 hours',
  hours_elapsed NUMERIC(6,2) NOT NULL DEFAULT 0,
  is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
  emergency_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  safety_risk BOOLEAN NOT NULL DEFAULT FALSE,
  language TEXT NOT NULL DEFAULT 'English',
  voice_used BOOLEAN NOT NULL DEFAULT FALSE,
  image_data_url TEXT,
  image_name TEXT,
  photo_evidence_review JSONB,
  accepted_by_staff BOOLEAN NOT NULL DEFAULT FALSE,
  info_requested BOOLEAN NOT NULL DEFAULT FALSE,
  info_request_prompt TEXT,
  escalation_tier INTEGER NOT NULL DEFAULT 0 CHECK (escalation_tier IN (0, 1, 2, 3)),
  escalated_to TEXT,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('pending', 'confirmed', 'reopened')) DEFAULT 'pending',
  reopen_count INTEGER NOT NULL DEFAULT 0,
  reopen_reason TEXT,
  ai_summary TEXT NOT NULL DEFAULT '',
  ai_reasoning TEXT NOT NULL DEFAULT '',
  ai_confidence NUMERIC(4,2) NOT NULL DEFAULT 0.92,
  similar_reports_count INTEGER NOT NULL DEFAULT 1,
  estimated_impact_students INTEGER NOT NULL DEFAULT 1,
  self_help JSONB NOT NULL DEFAULT '[]'::jsonb,
  resolved_at TIMESTAMPTZ,
  resolution_hours NUMERIC(6,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Complaint Updates (Timeline Events & Remarks)
CREATE TABLE IF NOT EXISTS complaint_updates (
  id TEXT PRIMARY KEY,
  complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  label TEXT NOT NULL,
  detail TEXT,
  actor TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  update_type TEXT NOT NULL CHECK (update_type IN ('timeline', 'remark', 'info_request', 'student_reply', 'escalation', 'resolution', 'reopen')),
  done BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('student', 'staff', 'admin', 'all')),
  recipient_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  complaint_id TEXT REFERENCES complaints(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  kind TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Student Feedback & Rating
CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  complaint_id TEXT NOT NULL UNIQUE REFERENCES complaints(id) ON DELETE CASCADE,
  student_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  staff_id TEXT REFERENCES staff(id) ON DELETE SET NULL,
  staff_rating INTEGER NOT NULL CHECK (staff_rating BETWEEN 1 AND 5),
  resolution_satisfaction TEXT NOT NULL,
  service_quality_feedback TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Escalations Audit Log (24h Dept Head / 48h Admin Officer / 72h Principal)
CREATE TABLE IF NOT EXISTS escalations (
  id TEXT PRIMARY KEY,
  complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  tier INTEGER NOT NULL CHECK (tier IN (1, 2, 3)),
  escalated_to TEXT NOT NULL,
  reason TEXT NOT NULL,
  hours_elapsed NUMERIC(6,2) NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Voice Helpdesk Call Sessions (Transcript, History, AI Analysis & Confirmation Status)
CREATE TABLE IF NOT EXISTS voice_sessions (
  id TEXT PRIMARY KEY,
  complaint_id TEXT REFERENCES complaints(id) ON DELETE SET NULL,
  student_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  voice_transcript TEXT NOT NULL DEFAULT '',
  conversation_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_ticket JSONB NOT NULL DEFAULT '{}'::jsonb,
  user_confirmation_status TEXT NOT NULL CHECK (user_confirmation_status IN ('pending_review', 'confirmed', 'cancelled')) DEFAULT 'pending_review',
  engine TEXT NOT NULL DEFAULT 'gemini',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_department ON complaints(department);
CREATE INDEX IF NOT EXISTS idx_complaints_student ON complaints(student_id);
CREATE INDEX IF NOT EXISTS idx_updates_complaint ON complaint_updates(complaint_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_role ON notifications(recipient_role, read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_escalations_complaint ON escalations(complaint_id, tier);
CREATE INDEX IF NOT EXISTS idx_voice_sessions_student ON voice_sessions(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_voice_sessions_complaint ON voice_sessions(complaint_id);

-- Enable Row Level Security across all tables.
-- Direct browser-role (anon / authenticated) writes to complaints, complaint_updates,
-- and notifications are blocked. All reads/writes flow through authorized Next.js API routes
-- using SUPABASE_SERVICE_ROLE_KEY (which bypasses RLS on the server).
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaint_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaint_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE escalations ENABLE ROW LEVEL SECURITY;
ALTER TABLE voice_sessions ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users','complaints','complaint_updates','notifications','feedback','escalations','voice_sessions'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_access" ON %I', t);
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON %I FROM anon, authenticated', t);
    EXECUTE format('REVOKE SELECT ON %I FROM anon, authenticated', t);
  END LOOP;

  -- Catalog / non-sensitive reference tables remain server-managed; drop broad write policies too.
  FOREACH t IN ARRAY ARRAY['departments','staff','complaint_categories']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_access" ON %I', t);
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON %I FROM anon, authenticated', t);
  END LOOP;
END $$;
