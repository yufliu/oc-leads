-- OC-Leads schema. Run once in Supabase SQL editor.

-- LEADS -------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  entered_by text not null default 'unknown',
  status text not null default 'New',
  archived boolean not null default false,

  city text not null,
  notes text,
  bedrooms int,
  bathrooms numeric,
  sqft_min int,
  length_of_stay text,
  move_in_date date,
  dates_flexible boolean default false,
  budget_amount numeric,
  budget_period text,           -- 'per month' | 'total'
  who_pays text,                -- Insurer | Employer | Tenant | Unknown
  num_people int,
  pets boolean default false,
  pets_note text,
  lead_source text,             -- Insurance | Corporate/relo | Referral | Other
  lead_type text,               -- Insurance housing | Corporate | Travel nurse | Other
  contact_name text,
  contact_phone text,
  contact_email text,
  furnished_required boolean default true,
  priority text                 -- Hot | Warm | Cold
);

-- CONTACTS (People / Outreach) -------------------------------------
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  added_by text not null default 'unknown',
  archived boolean not null default false,

  name text not null,
  company_role text,
  contact_type text,            -- Inventory source | Referral partner | Vendor | Industry/high-level | Other
  relationship_tier text,       -- Outreach | Keep warm
  phone text,
  email text,
  area text,
  outreach_status text,         -- To contact | Reached out | In talks | Active partner | Dead
  last_contacted date,
  next_follow_up date,
  notes text
);

-- ROW LEVEL SECURITY ------------------------------------------------
-- Link-access tool: anon may read/insert/update. No deletes from client
-- (UI uses soft archive). Tune later if you add real auth.
alter table public.leads enable row level security;
alter table public.contacts enable row level security;

create policy "leads_anon_select" on public.leads for select to anon using (true);
create policy "leads_anon_insert" on public.leads for insert to anon with check (true);
create policy "leads_anon_update" on public.leads for update to anon using (true) with check (true);

create policy "contacts_anon_select" on public.contacts for select to anon using (true);
create policy "contacts_anon_insert" on public.contacts for insert to anon with check (true);
create policy "contacts_anon_update" on public.contacts for update to anon using (true) with check (true);
