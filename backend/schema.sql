-- Bionova Enterprise Relational Storage Layout
-- SQLite migration DDL

PRAGMA foreign_keys = ON;

-- 1. Site Settings & Brand Configuration
CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by TEXT
);

-- 2. Departments & Scientific Divisions
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Team Members & Executive Faculty
CREATE TABLE IF NOT EXISTS team_members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  group_id TEXT NOT NULL DEFAULT 'managers',
  image_url TEXT,
  bio TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Courses & Events (Lifecycle & Capacity)
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL,
  format TEXT NOT NULL,
  duration TEXT NOT NULL DEFAULT '',
  price_amount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming','ongoing','completed','archived','draft')),
  capacity INTEGER NOT NULL DEFAULT 50,
  physical_capacity INTEGER DEFAULT 0,
  online_capacity INTEGER DEFAULT 50,
  delivery_format TEXT NOT NULL DEFAULT 'online' CHECK (delivery_format IN ('online','physical','hybrid')),
  online_platform TEXT,
  online_access_url TEXT,
  online_link_released INTEGER NOT NULL DEFAULT 0,
  physical_address TEXT,
  location_notes TEXT,
  start_date TEXT,
  end_date TEXT,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. Event Supplementary Files & Documents
CREATE TABLE IF NOT EXISTS event_files (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  session_number INTEGER NOT NULL DEFAULT 1,
  file_type TEXT NOT NULL DEFAULT 'pdf',
  file_url TEXT NOT NULL,
  file_size TEXT,
  release_timing TEXT NOT NULL DEFAULT 'before_event',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. Event Recordings & Video Archives
CREATE TABLE IF NOT EXISTS event_recordings (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('telegram','drive','aparat','youtube','other')),
  url TEXT NOT NULL,
  access_required TEXT NOT NULL DEFAULT 'attended' CHECK (access_required IN ('registered','attended','public')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 7. Event Archival Gallery (Photos & Video Highlights)
CREATE TABLE IF NOT EXISTS event_archive_gallery (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL CHECK (media_type IN ('photo','video')),
  url TEXT NOT NULL,
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 8. Users & Access Control
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student','admin','superadmin','financial_manager','event_coordinator')),
  is_staff INTEGER NOT NULL DEFAULT 0,
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 9. Attendance Tracking (Critical Requirement)
CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  session_number INTEGER NOT NULL DEFAULT 1,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_phone TEXT,
  user_email TEXT,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present','absent','excused')),
  notes TEXT,
  marked_by TEXT NOT NULL,
  marked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_course_session_user UNIQUE (course_id, session_number, user_id)
);

CREATE INDEX IF NOT EXISTS idx_attendance_course ON attendance_records(course_id, session_number);
CREATE INDEX IF NOT EXISTS idx_attendance_user ON attendance_records(user_id);

-- 10. Certificates & Issued Documents
CREATE TABLE IF NOT EXISTS participant_certificates (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL DEFAULT 'certificate' CHECK (doc_type IN ('certificate','transcript','recommendation','document')),
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size TEXT,
  issued_by TEXT NOT NULL,
  download_token TEXT NOT NULL UNIQUE,
  issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cert_user ON participant_certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_cert_course ON participant_certificates(course_id);

-- 11. Support Tickets & Messaging
CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_email TEXT,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('courses','finance','technical','research','general')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('user','admin')),
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  message TEXT NOT NULL,
  attachment_url TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 12. Questions on Ongoing Events
CREATE TABLE IF NOT EXISTS event_questions (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_email TEXT,
  question TEXT NOT NULL,
  answer TEXT,
  answered_by TEXT,
  answered_at TEXT,
  is_public_faq INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','answered','hidden')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_event_questions_course ON event_questions(course_id, is_public_faq);

-- 13. Internal Admin Chat
CREATE TABLE IF NOT EXISTS admin_chat_messages (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL REFERENCES users(id),
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 14. Admin-to-User Messages & SMS Dispatch
CREATE TABLE IF NOT EXISTS dispatched_messages (
  id TEXT PRIMARY KEY,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('single','event_group','all')),
  recipient_id TEXT,
  recipient_name TEXT,
  recipient_phone TEXT,
  course_id TEXT REFERENCES courses(id),
  channel TEXT NOT NULL CHECK (channel IN ('sms','in_app','email','telegram')),
  content TEXT NOT NULL,
  char_count INTEGER NOT NULL DEFAULT 0,
  segment_count INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','accepted','sent','delivered','failed')),
  failure_reason TEXT,
  dispatched_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 15. Contact Us Inquiries
CREATE TABLE IF NOT EXISTS contact_inquiries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  reply_note TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 16. Orders, Discounts & Waitlists
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_name TEXT NOT NULL,
  user_email TEXT,
  user_phone TEXT,
  service_id TEXT,
  service_title TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'درخواست ثبت شد',
  discount_code TEXT,
  tracking_code TEXT,
  receipt_image_url TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_waitlists (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  user_phone TEXT,
  user_email TEXT,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','notified','registered','cancelled')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_course_waitlist_user UNIQUE (course_id, user_id)
);

CREATE TABLE IF NOT EXISTS discount_codes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  percent INTEGER NOT NULL CHECK (percent BETWEEN 1 AND 100),
  expires_at TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
