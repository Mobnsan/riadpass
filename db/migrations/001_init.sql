create extension if not exists pgcrypto;

create table properties (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  address text not null default '',
  city text not null default '',
  phone text not null default '',
  cover_image text not null default '',
  stdn_number text not null default '',
  languages text[] not null default array['fr','en','es','ar'],
  link_expiry_days integer not null default 14 check (link_expiry_days between 1 and 90),
  retention_days integer not null default 365 check (retention_days between 30 and 3650),
  qr_hourly_limit integer not null default 30,
  created_at timestamptz not null default now()
);

create table users (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('receptionist', 'manager')),
  created_at timestamptz not null default now()
);

create table checkin_links (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  token text not null unique,
  type text not null check (type in ('personal', 'public_qr')),
  label text not null default '',
  status text not null default 'active' check (status in ('active', 'used', 'revoked')),
  expires_at timestamptz,
  created_by uuid references users(id) on delete set null,
  opened_at timestamptz,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table checkin_sessions (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  link_id uuid not null references checkin_links(id) on delete cascade,
  reference_code text not null,
  language text not null default 'en',
  adults integer not null default 1 check (adults between 1 and 20),
  children_under_18 integer not null default 0 check (children_under_18 between 0 and 20),
  arrival_date date not null,
  departure_date date not null,
  ip_hash text not null default '',
  submitted_at timestamptz not null default now(),
  unique (property_id, reference_code)
);

create table guests (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  session_id uuid references checkin_sessions(id) on delete cascade,
  is_primary boolean not null default true,
  status text not null default 'to_review' check (status in ('to_review', 'confirmed', 'rejected', 'declared')),
  reject_reason text not null default '',
  room text not null default '',
  last_name text not null,
  first_names text not null,
  sex text not null check (sex in ('F', 'M')),
  date_of_birth date not null,
  place_of_birth text not null,
  nationality text not null,
  country_of_residence text not null,
  address text not null,
  city text not null,
  document_type text not null check (document_type in ('passport', 'cnie', 'residence_permit', 'other')),
  document_number text not null,
  arrival_date date not null,
  departure_date date not null,
  occupation text not null,
  purpose text not null,
  organisation text not null check (organisation in ('direct', 'package', 'none', 'other')),
  scanned_fields text[] not null default '{}',
  signature_png text not null,
  sworn_at timestamptz not null default now(),
  source text not null default 'link' check (source in ('link', 'qr', 'reception')),
  confirmed_by uuid references users(id) on delete set null,
  confirmed_at timestamptz,
  declared_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (departure_date >= arrival_date)
);

create index guests_property_status on guests (property_id, status);
create index guests_property_arrival on guests (property_id, arrival_date);
create index links_property_created on checkin_links (property_id, created_at desc);

create table audit_log (
  id bigserial primary key,
  property_id uuid not null references properties(id) on delete cascade,
  user_id uuid references users(id) on delete set null,
  action text not null,
  target_type text not null default '',
  target_id text not null default '',
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index audit_property_created on audit_log (property_id, created_at desc);

create or replace function current_property_id() returns uuid
language sql stable as $$
  select nullif(current_setting('app.property_id', true), '')::uuid
$$;

alter table properties enable row level security;
alter table users enable row level security;
alter table checkin_links enable row level security;
alter table checkin_sessions enable row level security;
alter table guests enable row level security;
alter table audit_log enable row level security;

create policy property_isolation on properties for all using (id = current_property_id()) with check (id = current_property_id());
create policy property_isolation on users for all using (property_id = current_property_id()) with check (property_id = current_property_id());
create policy property_isolation on checkin_links for all using (property_id = current_property_id()) with check (property_id = current_property_id());
create policy property_isolation on checkin_sessions for all using (property_id = current_property_id()) with check (property_id = current_property_id());
create policy property_isolation on guests for all using (property_id = current_property_id()) with check (property_id = current_property_id());
create policy property_isolation on audit_log for all using (property_id = current_property_id()) with check (property_id = current_property_id());

create or replace function resolve_checkin_token(p_token text)
returns table (link_id uuid, property_id uuid, link_type text, link_status text, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.id, l.property_id, l.type, l.status, l.expires_at
  from checkin_links l
  where l.token = p_token
$$;

create or replace function find_user_for_login(p_email text)
returns table (user_id uuid, property_id uuid, password_hash text, role text, name text)
language sql stable security definer set search_path = public as $$
  select u.id, u.property_id, u.password_hash, u.role, u.name
  from users u
  where lower(u.email) = lower(p_email)
$$;

revoke all on function resolve_checkin_token(text) from public;
revoke all on function find_user_for_login(text) from public;
grant execute on function resolve_checkin_token(text) to riadpass_app;
grant execute on function find_user_for_login(text) to riadpass_app;
grant execute on function current_property_id() to riadpass_app;

grant usage on schema public to riadpass_app;
grant select, insert, update, delete on properties, users, checkin_links, checkin_sessions, guests, audit_log to riadpass_app;
grant usage, select on sequence audit_log_id_seq to riadpass_app;
