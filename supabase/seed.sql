-- ResolveX · Clean Production Reference Configuration for Supabase
-- Seeds only official department configurations and complaint taxonomy (zero demo tickets/users).

INSERT INTO departments (id, name, head_name, head_email, default_sla_hours, active, description) VALUES
  ('dept-electrical', 'Electrical', 'Head · Electrical Department', 'vatsal.mukesh.gurjar.9na@gmail.com', 12, true, 'High-voltage panels, switchboards, lighting, HVAC, fans, and lab power circuits.'),
  ('dept-plumbing', 'Plumbing', 'Head · Campus Maintenance & Plumbing', 'maintenance@resolvex.in', 18, true, 'Water supply lines, piping, drinking water tanks, washrooms, and facilities upkeep.'),
  ('dept-it', 'IT', 'Head · IT Services', 'it@resolvex.in', 16, true, 'Campus Wi-Fi access points, LAN switches, classroom projectors, and lab systems.'),
  ('dept-hostel', 'Hostel', 'Chief Warden · Hostel Management', 'hostel@resolvex.in', 24, true, 'Hostel blocks, student rooms, lifts, cleanliness, and shared residential facilities.'),
  ('dept-admin', 'Administration', 'Registrar · Administration', 'administration@resolvex.in', 48, true, 'ID cards, academic records, fee reconciliation, library support, and campus administration.'),
  ('dept-security', 'Security', 'Chief Security Officer · Security', 'security@resolvex.in', 4, true, 'Emergency safety response, fire/smoke dispatch, CCTV surveillance, medical, and gate control.')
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
