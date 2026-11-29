create table plans (
  code text primary key,
  name text not null,
  max_properties integer check (max_properties is null or max_properties > 0),
  monthly_price_mad integer not null check (monthly_price_mad >= 0),
  sort integer not null
);

insert into plans (code, name, max_properties, monthly_price_mad, sort) values
  ('free', 'Free', 1, 0, 0),
  ('basic', 'Basic', 3, 149, 1),
  ('pro', 'Pro', 15, 299, 2),
  ('scale', 'Scale', null, 499, 3);

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  plan text not null default 'free' references plans(code),
  trial_ends_at timestamptz,
  paid_until timestamptz,
  suspended_at timestamptz,
  suspended_reason text not null default '',
  created_at timestamptz not null default now()
);

alter table properties add column organization_id uuid;
update properties set organization_id = gen_random_uuid();
insert into organizations (id, name, plan, created_at)
select organization_id, name, 'free', created_at from properties;
alter table properties alter column organization_id set not null;
alter table properties add constraint properties_organization_fk foreign key (organization_id) references organizations(id) on delete cascade;
create index properties_organization on properties (organization_id, created_at, id);

drop policy property_isolation on users;
alter table users add column organization_id uuid references organizations(id) on delete cascade;
update users u set organization_id = p.organization_id from properties p where p.id = u.property_id;

create table user_properties (
  user_id uuid not null references users(id) on delete cascade,
  property_id uuid not null references properties(id) on delete cascade,
  primary key (user_id, property_id)
);
create index user_properties_property on user_properties (property_id);
insert into user_properties (user_id, property_id) select id, property_id from users;

alter table users drop column property_id;
alter table users add column email_verified boolean not null default false;
alter table users add column must_change_password boolean not null default false;
alter table users add column last_login_at timestamptz;
update users set email_verified = true;
create unique index users_email_lower on users (lower(email));
create index users_organization on users (organization_id);

alter table audit_log alter column property_id drop not null;
alter table audit_log add column organization_id uuid references organizations(id) on delete cascade;
update audit_log a set organization_id = p.organization_id from properties p where p.id = a.property_id;
create index audit_organization_created on audit_log (organization_id, created_at desc);

create table platform_audit (
  id bigserial primary key,
  admin_email text not null,
  action text not null,
  organization_id uuid,
  target_id text not null default '',
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table rate_limits (
  key text primary key,
  hits integer not null,
  window_start timestamptz not null
);

create or replace function current_org_id() returns uuid
language sql stable as $$
  select nullif(current_setting('app.org_id', true), '')::uuid
$$;

create or replace function effective_plan(p_plan text, p_trial_ends_at timestamptz, p_paid_until timestamptz) returns text
language sql stable as $$
  select case when p_paid_until > now() or p_trial_ends_at > now() then p_plan else 'free' end
$$;

alter table organizations enable row level security;
alter table user_properties enable row level security;

create policy org_isolation on organizations for all using (id = current_org_id()) with check (id = current_org_id());

drop policy property_isolation on properties;
create policy property_access on properties for all
  using (id = current_property_id() or organization_id = current_org_id())
  with check (organization_id = current_org_id());

create policy org_isolation on users for all
  using (organization_id = current_org_id())
  with check (organization_id = current_org_id());

create policy org_isolation on user_properties for all
  using (exists (select 1 from users u where u.id = user_id and u.organization_id = current_org_id()))
  with check (
    exists (select 1 from users u where u.id = user_id and u.organization_id = current_org_id())
    and exists (select 1 from properties p where p.id = property_id and p.organization_id = current_org_id())
  );

drop policy property_isolation on audit_log;
create policy audit_access on audit_log for all
  using (property_id = current_property_id() or organization_id = current_org_id())
  with check (property_id = current_property_id() or (property_id is null and organization_id = current_org_id()));

create or replace function property_state(p_property uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  v_org organizations%rowtype;
  v_limit integer;
  v_rank bigint;
begin
  select o.* into v_org from organizations o join properties p on p.organization_id = o.id where p.id = p_property;
  if not found then
    return 'missing';
  end if;
  if v_org.suspended_at is not null then
    return 'suspended';
  end if;
  select max_properties into v_limit from plans where code = effective_plan(v_org.plan, v_org.trial_ends_at, v_org.paid_until);
  if v_limit is null then
    return 'active';
  end if;
  select r.n into v_rank from (
    select p.id, row_number() over (order by p.created_at, p.id) as n from properties p where p.organization_id = v_org.id
  ) r where r.id = p_property;
  return case when v_rank > v_limit then 'locked' else 'active' end;
end
$$;

drop function find_user_for_login(text);
create function find_user_for_login(p_email text)
returns table (user_id uuid, organization_id uuid, password_hash text, role text, name text)
language sql stable security definer set search_path = public as $$
  select u.id, u.organization_id, u.password_hash, u.role, u.name
  from users u
  where lower(u.email) = lower(p_email)
$$;

drop function find_user_for_google(text, text);
create function find_user_for_google(p_sub text, p_email text)
returns table (user_id uuid, organization_id uuid, role text, name text)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  v users%rowtype;
begin
  select * into v from users u where u.google_sub = p_sub;
  if not found then
    select * into v from users u
    where lower(u.email) = lower(p_email) and u.google_sub is null and u.email_verified and u.role = 'manager'
    for update;
    if not found then
      return;
    end if;
    update users u set google_sub = p_sub where u.id = v.id;
    insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
    values (v.organization_id, v.id, 'google_linked', 'user', v.id::text, jsonb_build_object('email', p_email, 'how', 'matching email'));
  end if;
  if v.role <> 'manager' then
    return;
  end if;
  return query select v.id, v.organization_id, v.role, v.name;
end
$$;

create or replace function email_in_use(p_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from users u where lower(u.email) = lower(p_email))
$$;

create or replace function register_user(p_name text, p_email text, p_password_hash text, p_google_sub text, p_email_verified boolean)
returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  v_id uuid;
begin
  insert into users (organization_id, name, email, password_hash, google_sub, email_verified, role)
  values (null, p_name, lower(p_email), p_password_hash, p_google_sub, p_email_verified, 'manager')
  on conflict do nothing
  returning id into v_id;
  return v_id;
end
$$;

create or replace function staff_context(p_user uuid, p_property uuid)
returns table (
  user_id uuid, name text, email text, email_verified boolean, role text, must_change_password boolean, has_password boolean,
  organization_id uuid, organization_name text, suspended boolean, property_id uuid, property_count integer
)
language sql stable security definer set search_path = public as $$
  with u as (select * from users where id = p_user),
  accessible as (
    select p.id, p.created_at from properties p, u
    where p.organization_id = u.organization_id
      and (u.role = 'manager' or exists (select 1 from user_properties up where up.user_id = u.id and up.property_id = p.id))
  )
  select u.id, u.name, u.email, u.email_verified, u.role, u.must_change_password, u.password_hash is not null,
    u.organization_id, o.name, o.suspended_at is not null,
    (select a.id from accessible a order by (a.id = p_property) desc, a.created_at, a.id limit 1),
    (select count(*)::int from accessible)
  from u left join organizations o on o.id = u.organization_id
$$;

create or replace function create_organization(
  p_user uuid, p_organization_name text, p_plan text, p_trial_days integer,
  p_property_name text, p_slug text, p_city text, p_address text, p_phone text, p_qr_token text
)
returns table (organization_id uuid, property_id uuid)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_user users%rowtype;
  v_org uuid;
  v_property uuid;
begin
  select * into v_user from users u where u.id = p_user for update;
  if not found or v_user.organization_id is not null then
    return;
  end if;
  if not exists (select 1 from plans pl where pl.code = p_plan) then
    raise exception 'unknown plan %', p_plan;
  end if;
  insert into organizations (name, plan, trial_ends_at)
  values (p_organization_name, p_plan, case when p_plan <> 'free' then now() + make_interval(days => p_trial_days) end)
  returning id into v_org;
  insert into properties (organization_id, name, slug, city, address, phone)
  values (v_org, p_property_name, p_slug, p_city, p_address, p_phone)
  returning id into v_property;
  update users u set organization_id = v_org, role = 'manager' where u.id = p_user;
  insert into user_properties (user_id, property_id) values (p_user, v_property);
  insert into checkin_links (property_id, token, type, created_by) values (v_property, p_qr_token, 'public_qr', p_user);
  insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
  values (v_org, p_user, 'account_created', 'organization', v_org::text, jsonb_build_object('plan', p_plan));
  return query select v_org, v_property;
end
$$;

create or replace function add_property(
  p_organization uuid, p_user uuid, p_name text, p_slug text, p_city text, p_address text, p_phone text, p_qr_token text
)
returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  v_org organizations%rowtype;
  v_limit integer;
  v_count integer;
  v_property uuid;
begin
  select * into v_org from organizations o where o.id = p_organization for update;
  if not found or v_org.suspended_at is not null then
    return null;
  end if;
  if not exists (select 1 from users u where u.id = p_user and u.organization_id = p_organization and u.role = 'manager') then
    return null;
  end if;
  select max_properties into v_limit from plans where code = effective_plan(v_org.plan, v_org.trial_ends_at, v_org.paid_until);
  select count(*) into v_count from properties p where p.organization_id = p_organization;
  if v_limit is not null and v_count >= v_limit then
    return null;
  end if;
  insert into properties (organization_id, name, slug, city, address, phone)
  values (p_organization, p_name, p_slug, p_city, p_address, p_phone)
  returning id into v_property;
  insert into checkin_links (property_id, token, type, created_by) values (v_property, p_qr_token, 'public_qr', p_user);
  insert into audit_log (property_id, organization_id, user_id, action, target_type, target_id, detail)
  values (v_property, p_organization, p_user, 'property_added', 'property', v_property::text, jsonb_build_object('name', p_name));
  return v_property;
end
$$;

create or replace function choose_plan(p_organization uuid, p_user uuid, p_plan text, p_trial_days integer) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  v_org organizations%rowtype;
begin
  select * into v_org from organizations o where o.id = p_organization for update;
  if not found or not exists (select 1 from plans where code = p_plan) then
    return false;
  end if;
  if not exists (select 1 from users u where u.id = p_user and u.organization_id = p_organization and u.role = 'manager') then
    return false;
  end if;
  update organizations o set
    plan = p_plan,
    trial_ends_at = case when p_plan <> 'free' and v_org.trial_ends_at is null then now() + make_interval(days => p_trial_days) else v_org.trial_ends_at end
  where o.id = p_organization;
  insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
  values (p_organization, p_user, 'plan_changed', 'organization', p_organization::text, jsonb_build_object('from', v_org.plan, 'to', p_plan));
  return true;
end
$$;

create or replace function hit_rate_limit(p_key text, p_max integer, p_window_seconds integer) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  v_hits integer;
begin
  if random() < 0.02 then
    delete from rate_limits where window_start < now() - interval '1 day';
  end if;
  insert into rate_limits as r (key, hits, window_start) values (p_key, 1, now())
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end
$$;

create or replace function clear_rate_limit(p_key text) returns void
language sql volatile security definer set search_path = public as $$
  delete from rate_limits where key = p_key
$$;

create or replace function admin_list_organizations()
returns table (
  id uuid, name text, plan text, effective_plan text, trial_ends_at timestamptz, paid_until timestamptz, suspended_at timestamptz,
  created_at timestamptz, owner_email text, properties integer, staff integer, forms_30d integer
)
language sql stable security definer set search_path = public as $$
  select o.id, o.name, o.plan, effective_plan(o.plan, o.trial_ends_at, o.paid_until), o.trial_ends_at, o.paid_until, o.suspended_at, o.created_at,
    (select u.email from users u where u.organization_id = o.id and u.role = 'manager' order by u.created_at limit 1),
    (select count(*)::int from properties p where p.organization_id = o.id),
    (select count(*)::int from users u where u.organization_id = o.id),
    (select count(*)::int from guests g join properties p on p.id = g.property_id where p.organization_id = o.id and g.created_at > now() - interval '30 days')
  from organizations o
  order by o.created_at desc
$$;

create or replace function admin_organization_people(p_organization uuid)
returns table (id uuid, name text, email text, role text, email_verified boolean, google boolean, has_password boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select u.id, u.name, u.email, u.role, u.email_verified, u.google_sub is not null, u.password_hash is not null, u.created_at
  from users u where u.organization_id = p_organization
  order by u.role desc, u.created_at
$$;

create or replace function admin_organization_properties(p_organization uuid)
returns table (id uuid, name text, city text, state text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.city, property_state(p.id), p.created_at
  from properties p where p.organization_id = p_organization
  order by p.created_at, p.id
$$;

create or replace function admin_update_organization(
  p_admin_email text, p_organization uuid, p_plan text, p_trial_ends_at timestamptz, p_paid_until timestamptz, p_suspended boolean, p_reason text
) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  v_before organizations%rowtype;
begin
  select * into v_before from organizations o where o.id = p_organization for update;
  if not found or not exists (select 1 from plans where code = p_plan) then
    return false;
  end if;
  update organizations o set
    plan = p_plan,
    trial_ends_at = p_trial_ends_at,
    paid_until = p_paid_until,
    suspended_at = case when p_suspended then coalesce(v_before.suspended_at, now()) else null end,
    suspended_reason = case when p_suspended then p_reason else '' end
  where o.id = p_organization;
  insert into platform_audit (admin_email, action, organization_id, detail)
  values (p_admin_email, 'organization_updated', p_organization, jsonb_build_object(
    'plan', jsonb_build_array(v_before.plan, p_plan),
    'trial_ends_at', jsonb_build_array(v_before.trial_ends_at, p_trial_ends_at),
    'paid_until', jsonb_build_array(v_before.paid_until, p_paid_until),
    'suspended', jsonb_build_array(v_before.suspended_at is not null, p_suspended),
    'reason', p_reason));
  return true;
end
$$;

create or replace function admin_reset_password(p_admin_email text, p_user uuid, p_password_hash text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare
  v_org uuid;
begin
  update users u set password_hash = p_password_hash, must_change_password = true where u.id = p_user returning u.organization_id into v_org;
  if not found then
    return false;
  end if;
  insert into platform_audit (admin_email, action, organization_id, target_id) values (p_admin_email, 'password_reset', v_org, p_user::text);
  return true;
end
$$;

revoke all on function property_state(uuid) from public;
revoke all on function find_user_for_login(text) from public;
revoke all on function find_user_for_google(text, text) from public;
revoke all on function email_in_use(text) from public;
revoke all on function register_user(text, text, text, text, boolean) from public;
revoke all on function staff_context(uuid, uuid) from public;
revoke all on function create_organization(uuid, text, text, integer, text, text, text, text, text, text) from public;
revoke all on function add_property(uuid, uuid, text, text, text, text, text, text) from public;
revoke all on function choose_plan(uuid, uuid, text, integer) from public;
revoke all on function hit_rate_limit(text, integer, integer) from public;
revoke all on function clear_rate_limit(text) from public;
revoke all on function admin_list_organizations() from public;
revoke all on function admin_organization_people(uuid) from public;
revoke all on function admin_organization_properties(uuid) from public;
revoke all on function admin_update_organization(text, uuid, text, timestamptz, timestamptz, boolean, text) from public;
revoke all on function admin_reset_password(text, uuid, text) from public;

grant execute on function current_org_id() to riadpass_app;
grant execute on function effective_plan(text, timestamptz, timestamptz) to riadpass_app;
grant execute on function property_state(uuid) to riadpass_app;
grant execute on function find_user_for_login(text) to riadpass_app;
grant execute on function find_user_for_google(text, text) to riadpass_app;
grant execute on function email_in_use(text) to riadpass_app;
grant execute on function register_user(text, text, text, text, boolean) to riadpass_app;
grant execute on function staff_context(uuid, uuid) to riadpass_app;
grant execute on function create_organization(uuid, text, text, integer, text, text, text, text, text, text) to riadpass_app;
grant execute on function add_property(uuid, uuid, text, text, text, text, text, text) to riadpass_app;
grant execute on function choose_plan(uuid, uuid, text, integer) to riadpass_app;
grant execute on function hit_rate_limit(text, integer, integer) to riadpass_app;
grant execute on function clear_rate_limit(text) to riadpass_app;
grant execute on function admin_list_organizations() to riadpass_app;
grant execute on function admin_organization_people(uuid) to riadpass_app;
grant execute on function admin_organization_properties(uuid) to riadpass_app;
grant execute on function admin_update_organization(text, uuid, text, timestamptz, timestamptz, boolean, text) to riadpass_app;
grant execute on function admin_reset_password(text, uuid, text) to riadpass_app;

grant select on plans to riadpass_app;
grant select, update (name) on organizations to riadpass_app;
grant select, insert, delete on user_properties to riadpass_app;
