-- CampusResolve AI · Optional SQL Seed Data for Supabase
-- You can run this in Supabase SQL Editor OR click "Initialize Database" inside any dashboard.

INSERT INTO departments (id, name, head_name, head_email, default_sla_hours, active, description) VALUES
  ('dept-electrical', 'Electrical', 'Er. Rajesh Kulkarni', 'hod.electrical@acropolis.in', 12, true, 'High-voltage panels, MCBs, lighting, HVAC, fans, and lab power circuits.'),
  ('dept-plumbing', 'Plumbing', 'Er. Mohan Tiwari', 'hod.plumbing@acropolis.in', 18, true, 'Water supply risers, drinking water coolers, washrooms, and drainage lines.'),
  ('dept-it', 'IT', 'Prof. Nitin Joshi', 'hod.it@acropolis.in', 16, true, 'Campus Wi-Fi access points, LAN switches, smart classrooms, and lab PCs.'),
  ('dept-hostel', 'Hostel', 'Dr. Rekha Sharma', 'chief.warden@acropolis.in', 24, true, 'Hostel blocks A-D rooms, lifts, mess infrastructure, and common facilities.'),
  ('dept-admin', 'Administration', 'Prof. Meenakshi Dubey', 'registrar@acropolis.in', 48, true, 'Academic scheduling, classrooms, transport routes, and general campus requests.'),
  ('dept-security', 'Security', 'Col. Harish Rathore', 'cso@acropolis.in', 4, true, 'Emergency safety response, fire hazards, CCTV surveillance, and gate access.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO complaint_categories (id, name, default_department, default_priority, active) VALUES
  ('cat-1', 'Fire & Safety Hazard', 'Security', 'critical', true),
  ('cat-2', 'Electrical Fault', 'Electrical', 'high', true),
  ('cat-3', 'Plumbing & Water', 'Plumbing', 'high', true),
  ('cat-4', 'IT & Network', 'IT', 'high', true),
  ('cat-5', 'Hostel Maintenance', 'Hostel', 'medium', true),
  ('cat-6', 'Equipment Malfunction', 'Electrical', 'medium', true),
  ('cat-7', 'Administration & Academics', 'Administration', 'low', true),
  ('cat-8', 'Security & Access', 'Security', 'critical', true),
  ('cat-9', 'General Request', 'Administration', 'low', true)
ON CONFLICT (id) DO NOTHING;
