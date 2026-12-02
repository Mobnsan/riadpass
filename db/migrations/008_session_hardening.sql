alter table users add column session_version integer not null default 0;

create or replace function forget_refresh_tokens_on_password_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.password_hash is distinct from old.password_hash then
    delete from refresh_tokens where user_id = new.id;
    new.session_version := old.session_version + 1;
  end if;
  return new;
end
$$;

drop trigger users_password_changed on users;
create trigger users_password_changed
before update of password_hash on users
for each row execute function forget_refresh_tokens_on_password_change();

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
  if t.used_at is not null and t.used_at <= now() - interval '30 seconds' then
    delete from refresh_tokens r where r.family_id = t.family_id;
    return;
  end if;
  if t.used_at is null then
    update refresh_tokens r set used_at = now() where r.id = t.id;
  end if;
  insert into refresh_tokens (family_id, user_id, token_hash, property_id, persistent, lifetime_seconds, expires_at)
  values (t.family_id, t.user_id, p_new_hash, t.property_id, t.persistent, t.lifetime_seconds, now() + make_interval(secs => t.lifetime_seconds));
  return query
    select u.id, u.organization_id, u.role, u.name, t.property_id, t.persistent, t.lifetime_seconds, true
    from users u where u.id = t.user_id;
end
$$;

create or replace function refresh_family_persistent(p_hash text) returns boolean
language sql stable security definer set search_path = public as $$
  select persistent from refresh_tokens where token_hash = p_hash
$$;

drop function user_signed_in_devices(uuid);
create function user_signed_in_devices(p_user uuid, p_current_hash text) returns integer
language sql stable security definer set search_path = public as $$
  select count(distinct r.family_id)::int from refresh_tokens r
  where r.user_id = p_user and r.used_at is null and r.expires_at > now()
    and r.family_id is distinct from (select c.family_id from refresh_tokens c where c.token_hash = p_current_hash)
$$;

create or replace function revoke_user_refresh_tokens(p_user uuid, p_keep_hash text) returns integer
language plpgsql volatile security definer set search_path = public as $$
declare
  v_keep uuid := (select family_id from refresh_tokens where token_hash = p_keep_hash);
  v_count integer;
begin
  select count(distinct family_id)::int into v_count from refresh_tokens
  where user_id = p_user and family_id is distinct from v_keep and used_at is null and expires_at > now();
  delete from refresh_tokens where user_id = p_user and family_id is distinct from v_keep;
  update users set session_version = session_version + 1 where id = p_user;
  return v_count;
end
$$;

drop function staff_context(uuid, uuid);
create function staff_context(p_user uuid, p_property uuid)
returns table (
  user_id uuid, name text, email text, email_verified boolean, role text, must_change_password boolean, has_password boolean,
  organization_id uuid, organization_name text, suspended boolean, property_id uuid, property_count integer, ui_language text,
  session_version integer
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
    (select count(*)::int from accessible),
    u.ui_language,
    u.session_version
  from u left join organizations o on o.id = u.organization_id
$$;

create or replace function user_session_version(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select session_version from users where id = p_user
$$;

revoke all on function user_session_version(uuid) from public;
grant execute on function user_session_version(uuid) to riadpass_app;
revoke all on function refresh_family_persistent(text) from public;
revoke all on function user_signed_in_devices(uuid, text) from public;
revoke all on function staff_context(uuid, uuid) from public;
grant execute on function refresh_family_persistent(text) to riadpass_app;
grant execute on function user_signed_in_devices(uuid, text) to riadpass_app;
grant execute on function staff_context(uuid, uuid) to riadpass_app;
