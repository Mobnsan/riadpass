alter table users add column facebook_id text unique;

create or replace function find_user_for_facebook(p_id text)
returns table (user_id uuid, organization_id uuid, role text, name text)
language sql stable security definer set search_path = public as $$
  select u.id, u.organization_id, u.role, u.name from users u where u.facebook_id = p_id and u.role = 'manager'
$$;

create or replace function register_facebook_user(p_name text, p_email text, p_facebook_id text)
returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  v_id uuid;
begin
  insert into users (organization_id, name, email, password_hash, facebook_id, email_verified, role)
  values (null, p_name, lower(p_email), null, p_facebook_id, true, 'manager')
  on conflict do nothing
  returning id into v_id;
  return v_id;
end
$$;

revoke all on function find_user_for_facebook(text) from public;
revoke all on function register_facebook_user(text, text, text) from public;
grant execute on function find_user_for_facebook(text) to riadpass_app;
grant execute on function register_facebook_user(text, text, text) to riadpass_app;
