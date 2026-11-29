create or replace function find_user_for_reset(p_email text)
returns table (user_id uuid, name text)
language sql stable security definer set search_path = public as $$
  select u.id, u.name from users u where lower(u.email) = lower(p_email)
$$;

create or replace function reset_password(p_user uuid, p_email text, p_password_hash text)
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
  values (v.organization_id, v.id, 'password_reset_self', 'user', v.id::text, jsonb_build_object('how', 'google'));
  return query select v.id, v.organization_id, v.role, v.name;
end
$$;

revoke all on function find_user_for_reset(text) from public;
revoke all on function reset_password(uuid, text, text) from public;
grant execute on function find_user_for_reset(text) to riadpass_app;
grant execute on function reset_password(uuid, text, text) to riadpass_app;
