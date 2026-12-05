create table support_requests (
  id uuid primary key default gen_random_uuid(),
  topic text not null check (topic in ('question', 'billing', 'access', 'correction', 'deletion', 'emails', 'other')),
  name text not null,
  email text not null,
  message text not null,
  user_id uuid references users(id) on delete set null,
  organization_id uuid references organizations(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);

create index support_requests_status on support_requests (status, created_at desc);
alter table support_requests enable row level security;

create table retention_runs (
  id bigserial primary key,
  guests_deleted integer not null,
  sessions_deleted integer not null,
  created_at timestamptz not null default now()
);

alter table retention_runs enable row level security;

create or replace function create_support_request(p_topic text, p_name text, p_email text, p_message text, p_user uuid)
returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  v_id uuid;
begin
  insert into support_requests (topic, name, email, message, user_id, organization_id)
  values (p_topic, left(p_name, 120), lower(left(p_email, 200)), left(p_message, 4000), p_user,
    (select u.organization_id from users u where u.id = p_user))
  returning id into v_id;
  delete from support_requests where status = 'done' and handled_at < now() - interval '2 years';
  return v_id;
end
$$;

create or replace function admin_list_support_requests()
returns table (id uuid, topic text, name text, email text, message text, status text, created_at timestamptz, handled_at timestamptz, organization_id uuid, organization_name text, plan text)
language sql stable security definer set search_path = public as $$
  select r.id, r.topic, r.name, r.email, r.message, r.status, r.created_at, r.handled_at, r.organization_id, o.name,
    case when o.id is null then null else effective_plan(o.plan, o.trial_ends_at, o.paid_until) end
  from support_requests r left join organizations o on o.id = r.organization_id
  order by (r.status = 'open') desc,
    case when r.status = 'open' and r.topic in ('deletion', 'access', 'correction') then 0 else 1 end,
    case when r.status = 'open' and effective_plan(o.plan, o.trial_ends_at, o.paid_until) in ('pro', 'scale') then 0 else 1 end,
    r.created_at desc
  limit 300
$$;

create or replace function admin_set_support_request(p_admin_email text, p_id uuid, p_done boolean)
returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  update support_requests set status = case when p_done then 'done' else 'open' end, handled_at = case when p_done then now() else null end where id = p_id;
  if not found then
    return false;
  end if;
  insert into platform_audit (admin_email, action, target_id, detail) values (p_admin_email, case when p_done then 'request_done' else 'request_reopened' end, p_id::text, '{}');
  return true;
end
$$;

create or replace function purge_expired_guest_data()
returns table (guests_deleted integer, sessions_deleted integer)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_guests integer;
  v_sessions integer;
begin
  delete from guests g using properties p
  where p.id = g.property_id and g.departure_date < current_date - p.retention_days;
  get diagnostics v_guests = row_count;
  delete from checkin_sessions s using properties p
  where p.id = s.property_id and s.departure_date < current_date - p.retention_days
    and not exists (select 1 from guests g where g.session_id = s.id);
  get diagnostics v_sessions = row_count;
  delete from refresh_tokens where expires_at < now() - interval '7 days';
  delete from email_codes where created_at < now() - interval '2 days';
  delete from email_log where created_at < now() - interval '90 days';
  delete from rate_limits where window_start < now() - interval '2 days';
  insert into retention_runs (guests_deleted, sessions_deleted) values (v_guests, v_sessions);
  delete from retention_runs where created_at < now() - interval '1 year';
  return query select v_guests, v_sessions;
end
$$;

create or replace function delete_own_account(p_user uuid, p_confirm text)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  v users%rowtype;
  v_org organizations%rowtype;
begin
  select * into v from users u where u.id = p_user for update;
  if not found then
    return 'missing';
  end if;
  if v.organization_id is null then
    delete from users where id = p_user;
    insert into platform_audit (admin_email, action, target_id, detail) values ('self', 'account_deleted', p_user::text, jsonb_build_object('scope', 'user'));
    return 'deleted';
  end if;
  if v.role <> 'manager' then
    return 'not_manager';
  end if;
  select * into v_org from organizations o where o.id = v.organization_id for update;
  if lower(trim(p_confirm)) <> lower(trim(v_org.name)) then
    return 'confirm';
  end if;
  delete from organizations where id = v_org.id;
  insert into platform_audit (admin_email, action, organization_id, target_id, detail)
  values ('self', 'account_deleted', v_org.id, p_user::text, jsonb_build_object('scope', 'organization'));
  return 'deleted';
end
$$;

revoke all on function create_support_request(text, text, text, text, uuid) from public;
revoke all on function admin_list_support_requests() from public;
revoke all on function admin_set_support_request(text, uuid, boolean) from public;
revoke all on function purge_expired_guest_data() from public;
revoke all on function delete_own_account(uuid, text) from public;
grant execute on function create_support_request(text, text, text, text, uuid) to riadpass_app;
grant execute on function admin_list_support_requests() to riadpass_app;
grant execute on function admin_set_support_request(text, uuid, boolean) to riadpass_app;
grant execute on function purge_expired_guest_data() to riadpass_app;
grant execute on function delete_own_account(uuid, text) to riadpass_app;
