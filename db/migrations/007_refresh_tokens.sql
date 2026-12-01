create table refresh_tokens (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  property_id uuid,
  persistent boolean not null,
  lifetime_seconds integer not null check (lifetime_seconds > 0),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  used_at timestamptz
);

create index refresh_tokens_user on refresh_tokens (user_id);
create index refresh_tokens_family on refresh_tokens (family_id);
alter table refresh_tokens enable row level security;

create or replace function issue_refresh_token(p_user uuid, p_hash text, p_property uuid, p_persistent boolean, p_lifetime_seconds integer)
returns timestamptz
language plpgsql volatile security definer set search_path = public as $$
declare
  v_expires timestamptz := now() + make_interval(secs => p_lifetime_seconds);
begin
  if not exists (select 1 from users where id = p_user) then
    return null;
  end if;
  delete from refresh_tokens where user_id = p_user and expires_at < now();
  insert into refresh_tokens (family_id, user_id, token_hash, property_id, persistent, lifetime_seconds, expires_at)
  values (gen_random_uuid(), p_user, p_hash, p_property, p_persistent, p_lifetime_seconds, v_expires);
  return v_expires;
end
$$;

create or replace function rotate_refresh_token(p_hash text, p_new_hash text)
returns table (user_id uuid, organization_id uuid, role text, name text, property_id uuid, persistent boolean, lifetime_seconds integer, rotated boolean)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  t refresh_tokens%rowtype;
begin
  select * into t from refresh_tokens r where r.token_hash = p_hash for update;
  if not found or t.expires_at <= now() then
    return;
  end if;
  if t.used_at is not null then
    if t.used_at > now() - interval '30 seconds' then
      return query
        select u.id, u.organization_id, u.role, u.name, t.property_id, t.persistent, t.lifetime_seconds, false
        from users u where u.id = t.user_id;
      return;
    end if;
    delete from refresh_tokens r where r.family_id = t.family_id;
    return;
  end if;
  update refresh_tokens r set used_at = now() where r.id = t.id;
  insert into refresh_tokens (family_id, user_id, token_hash, property_id, persistent, lifetime_seconds, expires_at)
  values (t.family_id, t.user_id, p_new_hash, t.property_id, t.persistent, t.lifetime_seconds, now() + make_interval(secs => t.lifetime_seconds));
  delete from refresh_tokens r where r.family_id = t.family_id and r.used_at < now() - interval '1 hour';
  return query
    select u.id, u.organization_id, u.role, u.name, t.property_id, t.persistent, t.lifetime_seconds, true
    from users u where u.id = t.user_id;
end
$$;

create or replace function set_refresh_property(p_hash text, p_property uuid) returns void
language sql volatile security definer set search_path = public as $$
  update refresh_tokens set property_id = p_property
  where family_id = (select family_id from refresh_tokens where token_hash = p_hash)
$$;

create or replace function revoke_refresh_family(p_hash text) returns void
language sql volatile security definer set search_path = public as $$
  delete from refresh_tokens where family_id = (select family_id from refresh_tokens where token_hash = p_hash)
$$;

create or replace function revoke_user_refresh_tokens(p_user uuid, p_keep_hash text) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare
  v_keep uuid := (select family_id from refresh_tokens where token_hash = p_keep_hash);
  v_count integer;
begin
  with gone as (
    delete from refresh_tokens where user_id = p_user and family_id is distinct from v_keep returning family_id
  )
  select count(distinct family_id)::int into v_count from gone;
  return v_count;
end
$$;

create or replace function user_signed_in_devices(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(distinct family_id)::int from refresh_tokens where user_id = p_user and used_at is null and expires_at > now()
$$;

create or replace function forget_refresh_tokens_on_password_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.password_hash is distinct from old.password_hash then
    delete from refresh_tokens where user_id = new.id;
  end if;
  return new;
end
$$;

create trigger users_password_changed
after update of password_hash on users
for each row execute function forget_refresh_tokens_on_password_change();

revoke all on function issue_refresh_token(uuid, text, uuid, boolean, integer) from public;
revoke all on function rotate_refresh_token(text, text) from public;
revoke all on function set_refresh_property(text, uuid) from public;
revoke all on function revoke_refresh_family(text) from public;
revoke all on function revoke_user_refresh_tokens(uuid, text) from public;
revoke all on function user_signed_in_devices(uuid) from public;
grant execute on function issue_refresh_token(uuid, text, uuid, boolean, integer) to riadpass_app;
grant execute on function rotate_refresh_token(text, text) to riadpass_app;
grant execute on function set_refresh_property(text, uuid) to riadpass_app;
grant execute on function revoke_refresh_family(text) to riadpass_app;
grant execute on function revoke_user_refresh_tokens(uuid, text) to riadpass_app;
grant execute on function user_signed_in_devices(uuid) to riadpass_app;
