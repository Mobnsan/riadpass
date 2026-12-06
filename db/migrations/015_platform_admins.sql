create table platform_admins (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

alter table platform_admins enable row level security;

create or replace function is_platform_admin(p_email text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where email = lower(trim(p_email)))
$$;

revoke all on function is_platform_admin(text) from public;
grant execute on function is_platform_admin(text) to riadpass_app;
