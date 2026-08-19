-- SideHustleOS initial schema.
--
-- Everything is scoped to a single freelancer through user_id and locked down
-- with row level security. The only rows that ever leave that boundary are
-- invoices and proposals fetched by their unguessable public_token, which the
-- app reads through the service role client on the public pages.

create extension if not exists "uuid-ossp";
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profile
-- ---------------------------------------------------------------------------

create table freelancer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  updated_at timestamptz default now(),
  -- Business identity
  display_name text not null,
  business_name text,
  uen text,
  email text not null,
  phone text,
  address text,
  -- Tax
  is_gst_registered boolean default false,
  gst_rate numeric default 0.09,
  -- Payment
  paynow_number text,                      -- phone (+65XXXXXXXX) or UEN
  paynow_type text default 'mobile' check (paynow_type in ('mobile', 'uen')),
  bank_name text,
  bank_account_number text,
  -- Invoice defaults
  default_payment_terms_days integer default 14,
  default_currency text default 'SGD',
  invoice_prefix text default 'INV',
  invoice_counter integer default 1,
  -- Branding
  logo_url text,
  brand_color text default '#111827',
  -- Billing. Free tier caps active projects and invoices per month.
  plan text default 'free' check (plan in ('free', 'pro'))
);

-- ---------------------------------------------------------------------------
-- Clients
-- ---------------------------------------------------------------------------

create table clients (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  name text not null,
  company text,
  email text,
  phone text,
  contact_person text,
  billing_address text,
  notes text,
  -- Rollups, maintained by trigger. Never write these from the app.
  total_projects integer default 0,
  total_billed numeric default 0,
  total_paid numeric default 0
);

-- ---------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------

create table projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  name text not null,
  description text,
  project_type text,
  status text default 'scoping' check (status in (
    'scoping', 'proposal_sent', 'active', 'on_hold', 'completed', 'cancelled'
  )),
  start_date date,
  deadline date,
  pricing_type text check (pricing_type in ('fixed', 'hourly', 'retainer')),
  fixed_price numeric,
  hourly_rate numeric,
  estimated_hours numeric,
  deliverables text[] default '{}',
  -- Rollups, maintained by trigger.
  total_hours_tracked numeric default 0,
  total_invoiced numeric default 0,
  total_paid numeric default 0
);

-- ---------------------------------------------------------------------------
-- Time entries
-- ---------------------------------------------------------------------------

create table time_entries (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_minutes integer,
  description text,
  is_billable boolean default true,
  is_invoiced boolean default false
);

-- At most one timer may be running at a time. A running entry is one with no
-- ended_at, so a partial unique index gives us that guarantee for free.
create unique index idx_one_running_timer
  on time_entries(user_id)
  where ended_at is null;

-- ---------------------------------------------------------------------------
-- Invoices
-- ---------------------------------------------------------------------------

create table invoices (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references projects(id) on delete set null,
  client_id uuid references clients(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  invoice_number text not null,
  public_token text unique not null default encode(gen_random_bytes(12), 'hex'),
  -- Client details are snapshotted so an old invoice never changes when the
  -- client record is edited later.
  client_name text not null,
  client_email text,
  client_company text,
  client_address text,
  line_items jsonb not null default '[]',
  -- Which time entries were rolled into this invoice. Kept so deleting a draft
  -- can release exactly those hours back to unbilled, and no others.
  time_entry_ids uuid[] default '{}',
  subtotal numeric not null,
  discount_amount numeric default 0,
  gst_amount numeric default 0,
  total numeric not null,
  currency text default 'SGD',
  issue_date date not null,
  due_date date not null,
  payment_terms_days integer default 14,
  notes text,
  paynow_number text,
  paynow_type text,
  bank_details text,
  status text default 'draft' check (status in (
    'draft', 'sent', 'viewed', 'partial', 'paid', 'overdue', 'cancelled'
  )),
  sent_at timestamptz,
  viewed_at timestamptz,
  paid_at timestamptz,
  paid_amount numeric default 0,
  chase_count integer default 0,
  last_chased_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Proposals
-- ---------------------------------------------------------------------------

create table proposals (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  created_at timestamptz default now(),
  public_token text unique not null default encode(gen_random_bytes(12), 'hex'),
  project_title text not null,
  project_type text,
  proposal_markdown text not null,
  quoted_amount numeric,
  pricing_type text,
  client_name text,
  client_email text,
  status text default 'draft' check (status in ('draft', 'sent', 'accepted', 'rejected', 'expired')),
  sent_at timestamptz,
  viewed_at timestamptz,
  expires_at timestamptz,
  accepted_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index idx_projects_user on projects(user_id, status, created_at desc);
create index idx_projects_client on projects(client_id);
create index idx_invoices_user on invoices(user_id, status, due_date);
create index idx_invoices_overdue on invoices(user_id, due_date, status)
  where status in ('sent', 'viewed', 'partial');
create index idx_invoices_project on invoices(project_id);
create index idx_time_entries_project on time_entries(project_id, started_at desc);
create index idx_time_entries_user on time_entries(user_id, started_at desc);
create index idx_clients_user on clients(user_id, name);
create index idx_proposals_user on proposals(user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Rollups
--
-- Every derived total is recomputed from source rows rather than nudged up and
-- down, so a deleted time entry or a cancelled invoice can never leave a
-- project showing revenue that is not there.
-- ---------------------------------------------------------------------------

create or replace function refresh_project_totals(p_project_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_project_id is null then return; end if;

  update projects p set
    total_hours_tracked = coalesce((
      select sum(duration_minutes) / 60.0
      from time_entries t
      where t.project_id = p.id and t.duration_minutes is not null
    ), 0),
    total_invoiced = coalesce((
      select sum(i.total) from invoices i
      where i.project_id = p.id and i.status not in ('draft', 'cancelled')
    ), 0),
    total_paid = coalesce((
      select sum(i.paid_amount) from invoices i
      where i.project_id = p.id and i.status <> 'cancelled'
    ), 0),
    updated_at = now()
  where p.id = p_project_id;
end;
$$;

create or replace function refresh_client_totals(p_client_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_client_id is null then return; end if;

  update clients c set
    total_projects = coalesce((
      select count(*) from projects p
      where p.client_id = c.id and p.status <> 'cancelled'
    ), 0),
    total_billed = coalesce((
      select sum(i.total) from invoices i
      where i.client_id = c.id and i.status not in ('draft', 'cancelled')
    ), 0),
    total_paid = coalesce((
      select sum(i.paid_amount) from invoices i
      where i.client_id = c.id and i.status <> 'cancelled'
    ), 0)
  where c.id = p_client_id;
end;
$$;

create or replace function on_time_entry_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform refresh_project_totals(coalesce(new.project_id, old.project_id));
  if tg_op = 'UPDATE' and new.project_id is distinct from old.project_id then
    perform refresh_project_totals(old.project_id);
  end if;
  return coalesce(new, old);
end;
$$;

create trigger trg_time_entry_totals
  after insert or update or delete on time_entries
  for each row execute function on_time_entry_change();

create or replace function on_invoice_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform refresh_project_totals(coalesce(new.project_id, old.project_id));
  perform refresh_client_totals(coalesce(new.client_id, old.client_id));
  if tg_op = 'UPDATE' then
    if new.project_id is distinct from old.project_id then
      perform refresh_project_totals(old.project_id);
    end if;
    if new.client_id is distinct from old.client_id then
      perform refresh_client_totals(old.client_id);
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

create trigger trg_invoice_totals
  after insert or update or delete on invoices
  for each row execute function on_invoice_change();

create or replace function on_project_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform refresh_client_totals(coalesce(new.client_id, old.client_id));
  if tg_op = 'UPDATE' and new.client_id is distinct from old.client_id then
    perform refresh_client_totals(old.client_id);
  end if;
  return coalesce(new, old);
end;
$$;

create trigger trg_project_client_totals
  after insert or update or delete on projects
  for each row execute function on_project_change();

-- ---------------------------------------------------------------------------
-- Invoice numbering
--
-- Bumping the counter inside a single UPDATE ... RETURNING keeps two invoices
-- created at the same moment from claiming the same number.
-- ---------------------------------------------------------------------------

create or replace function next_invoice_number(p_user_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_prefix text;
  v_counter integer;
begin
  update freelancer_profiles
    set invoice_counter = invoice_counter + 1
    where user_id = p_user_id
    returning invoice_prefix, invoice_counter - 1 into v_prefix, v_counter;

  if v_counter is null then
    raise exception 'No profile for user %', p_user_id;
  end if;

  return format('%s-%s-%s', coalesce(v_prefix, 'INV'),
                to_char(now() at time zone 'Asia/Singapore', 'YYYY'),
                lpad(v_counter::text, 3, '0'));
end;
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table freelancer_profiles enable row level security;
alter table clients enable row level security;
alter table projects enable row level security;
alter table time_entries enable row level security;
alter table invoices enable row level security;
alter table proposals enable row level security;

create policy "own_profile" on freelancer_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own_clients" on clients
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own_projects" on projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own_time" on time_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own_invoices" on invoices
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own_proposals" on proposals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
