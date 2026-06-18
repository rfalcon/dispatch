-- Dispatch schema — run once in the Supabase SQL editor (single project)
-- Merges Inflow + Throughline + adds Task spine and patient unification FK

-- ─── Patients & encounters ────────────────────────────────────────────────────

create table if not exists patients (
  id   uuid primary key default gen_random_uuid(),
  name text not null,
  age  int  not null,
  sex  text not null
);

create table if not exists encounters (
  id         uuid primary key default gen_random_uuid(),
  patient_id uuid references patients(id) on delete cascade,
  date       date not null,
  source     text not null check (source in ('visit', 'ai_scribe', 'phone')),
  note       text not null
);

create table if not exists appointments (
  id           uuid primary key default gen_random_uuid(),
  patient_id   uuid references patients(id) on delete cascade,
  visit_date   date not null,
  visit_time   time not null,
  agenda       text not null
);

create table if not exists briefs (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete cascade,
  generated_at   timestamptz default now(),
  brief_json     jsonb not null,
  accepted_actions jsonb default '{}',
  unique(appointment_id)
);

-- ─── Inbox / triage ───────────────────────────────────────────────────────────

create table if not exists inbox_items (
  id           text primary key,
  channel      text not null,
  received     timestamptz not null,
  sender       text not null,
  patient_ref  text,
  patient_name text not null,
  patient_uuid uuid references patients(id),   -- unified link to patients table
  raw_text     text not null,
  ground_truth jsonb not null default '{}'
);

create table if not exists triage_results (
  id               uuid primary key default gen_random_uuid(),
  item_id          text references inbox_items(id) on delete cascade,
  type             text not null,
  result_status    text not null,
  urgency          text not null,
  one_line_summary text not null,
  disposition      text not null,
  draft_action     text not null default '',
  reason_flagged   text not null default '',
  confidence       text not null default 'medium',
  rule_engaged     boolean not null default false,
  generated_at     timestamptz not null default now()
);

create table if not exists triage_actions (
  id               uuid primary key default gen_random_uuid(),
  item_id          text not null,
  triage_result_id uuid not null,
  decision         text not null check (decision in ('actioned', 'escalated', 'snoozed')),
  acted_at         timestamptz not null default now()
);

-- ─── Form fill ────────────────────────────────────────────────────────────────

create table if not exists form_results (
  id           uuid primary key default gen_random_uuid(),
  item_id      text references inbox_items(id) on delete cascade,
  form_name    text not null,
  fields_json  jsonb not null,
  confidence   text not null default 'medium',
  generated_at timestamptz not null default now(),
  unique(item_id)
);

-- ─── Referral resubmission ────────────────────────────────────────────────────

create table if not exists referral_results (
  id             uuid primary key default gen_random_uuid(),
  item_id        text references inbox_items(id) on delete cascade,
  clinic         text not null,
  referral_text  text not null,
  addressed_gaps jsonb not null default '[]',
  confidence     text not null default 'medium',
  generated_at   timestamptz not null default now(),
  unique(item_id)
);

-- ─── Safety net (open loops) ─────────────────────────────────────────────────

create table if not exists safety_results (
  id           uuid primary key default gen_random_uuid(),
  loops_json   jsonb not null,
  generated_at timestamptz not null default now()
);

-- ─── Task queue (connective tissue) ──────────────────────────────────────────

create table if not exists tasks (
  id           uuid primary key default gen_random_uuid(),
  source_kind  text not null check (source_kind in ('triage','form','referral','safety','consult')),
  source_id    text,
  patient_id   uuid references patients(id),
  patient_name text not null,
  title        text not null,
  body         text not null default '',
  assignee     text not null default 'MD' check (assignee in ('MD','nurse','MOA')),
  status       text not null default 'open' check (status in ('open','done','snoozed')),
  confidence   text not null default 'medium',
  created_at   timestamptz not null default now()
);

-- ─── Multi-tenant: clinics & clinician profiles ──────────────────────────────

create table if not exists clinics (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  city       text not null default '',
  country    text not null default '',
  timezone   text not null default 'America/Toronto',
  created_at timestamptz default now()
);

create table if not exists profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  clinic_id  uuid references clinics(id),
  full_name  text,
  role       text not null default 'clinician' check (role in ('admin', 'clinician')),
  email      text,
  created_at timestamptz default now()
);

-- ─── Disable RLS (synthetic demo) ────────────────────────────────────────────

alter table patients          disable row level security;
alter table encounters        disable row level security;
alter table appointments      disable row level security;
alter table briefs            disable row level security;
alter table inbox_items       disable row level security;
alter table triage_results    disable row level security;
alter table triage_actions    disable row level security;
alter table form_results      disable row level security;
alter table referral_results  disable row level security;
alter table safety_results    disable row level security;
alter table tasks             disable row level security;
alter table clinics           disable row level security;
alter table profiles          disable row level security;
