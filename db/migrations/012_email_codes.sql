create table email_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  email text not null,
  purpose text not null check (purpose in ('verify', 'reset')),
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index email_codes_user_purpose on email_codes (user_id, purpose, created_at desc);

create table email_log (
  id bigserial primary key,
  user_id uuid references users(id) on delete set null,
  purpose text not null,
  provider text not null,
  ok boolean not null,
  error text not null default '',
  created_at timestamptz not null default now()
);

create table email_test_outbox (
  id bigserial primary key,
  recipient text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);

alter table email_codes enable row level security;
alter table email_log enable row level security;
alter table email_test_outbox enable row level security;

create or replace function create_email_code(p_user uuid, p_purpose text, p_hash text, p_ttl_seconds integer, p_cooldown_seconds integer)
returns table (code_id uuid, email text, name text, ui_language text, wait_seconds integer)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_user users%rowtype;
  v_last timestamptz;
  v_id uuid;
begin
  select * into v_user from users u where u.id = p_user;
  if not found then
    return;
  end if;
  select max(c.created_at) into v_last from email_codes c where c.user_id = p_user and c.purpose = p_purpose;
  if v_last is not null and v_last > now() - make_interval(secs => p_cooldown_seconds) then
    return query select null::uuid, v_user.email, v_user.name, v_user.ui_language,
      ceil(extract(epoch from (v_last + make_interval(secs => p_cooldown_seconds) - now())))::integer;
    return;
  end if;
  update email_codes c set used_at = now() where c.user_id = p_user and c.purpose = p_purpose and c.used_at is null;
  delete from email_codes c where c.created_at < now() - interval '2 days';
  insert into email_codes (user_id, email, purpose, code_hash, expires_at)
  values (p_user, lower(v_user.email), p_purpose, p_hash, now() + make_interval(secs => p_ttl_seconds))
  returning id into v_id;
  return query select v_id, v_user.email, v_user.name, v_user.ui_language, 0;
end
$$;

create or replace function check_email_code(p_user uuid, p_purpose text, p_hash text, p_max_attempts integer)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  v email_codes%rowtype;
  v_email text;
begin
  select lower(u.email) into v_email from users u where u.id = p_user;
  select * into v from email_codes c
  where c.user_id = p_user and c.purpose = p_purpose and c.used_at is null
  order by c.created_at desc limit 1
  for update;
  if not found or v.email <> v_email then
    return 'missing';
  end if;
  if v.expires_at < now() then
    return 'expired';
  end if;
  if v.attempts >= p_max_attempts then
    return 'locked';
  end if;
  if v.code_hash <> p_hash then
    update email_codes set attempts = attempts + 1 where id = v.id;
    return case when v.attempts + 1 >= p_max_attempts then 'locked' else 'wrong' end;
  end if;
  update email_codes set used_at = now() where id = v.id;
  if p_purpose = 'verify' then
    update users set email_verified = true where id = p_user;
    insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
    select u.organization_id, u.id, 'email_verified', 'user', u.id::text, jsonb_build_object('how', 'code') from users u where u.id = p_user;
  end if;
  return 'ok';
end
$$;

create or replace function log_email(p_user uuid, p_purpose text, p_provider text, p_ok boolean, p_error text)
returns void
language sql volatile security definer set search_path = public as $$
  insert into email_log (user_id, purpose, provider, ok, error) values (p_user, p_purpose, p_provider, p_ok, left(p_error, 300));
  delete from email_log where created_at < now() - interval '90 days' and random() < 0.05;
$$;

create or replace function capture_test_email(p_recipient text, p_subject text, p_body text)
returns void
language sql volatile security definer set search_path = public as $$
  insert into email_test_outbox (recipient, subject, body) values (lower(p_recipient), p_subject, p_body);
$$;

create or replace function reset_password(p_user uuid, p_email text, p_password_hash text, p_how text)
returns table (user_id uuid, organization_id uuid, role text, name text)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  v users%rowtype;
begin
  update users u set password_hash = p_password_hash, must_change_password = false, email_verified = true
  where u.id = p_user and lower(u.email) = lower(p_email)
  returning * into v;
  if not found then
    return;
  end if;
  insert into audit_log (organization_id, user_id, action, target_type, target_id, detail)
  values (v.organization_id, v.id, 'password_reset_self', 'user', v.id::text, jsonb_build_object('how', case when p_how in ('google', 'email') then p_how else 'google' end));
  return query select v.id, v.organization_id, v.role, v.name;
end
$$;

revoke all on function create_email_code(uuid, text, text, integer, integer) from public;
revoke all on function check_email_code(uuid, text, text, integer) from public;
revoke all on function log_email(uuid, text, text, boolean, text) from public;
revoke all on function capture_test_email(text, text, text) from public;
revoke all on function reset_password(uuid, text, text, text) from public;
grant execute on function create_email_code(uuid, text, text, integer, integer) to riadpass_app;
grant execute on function check_email_code(uuid, text, text, integer) to riadpass_app;
grant execute on function log_email(uuid, text, text, boolean, text) to riadpass_app;
grant execute on function capture_test_email(text, text, text) to riadpass_app;
grant execute on function reset_password(uuid, text, text, text) to riadpass_app;
