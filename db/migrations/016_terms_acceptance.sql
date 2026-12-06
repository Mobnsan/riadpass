alter table users add column if not exists terms_accepted_at timestamptz;

create or replace function register_user(p_name text, p_email text, p_password_hash text, p_google_sub text, p_email_verified boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  insert into users (organization_id, name, email, password_hash, google_sub, email_verified, role, terms_accepted_at)
  values (null, p_name, lower(p_email), p_password_hash, p_google_sub, p_email_verified, 'manager', now())
  on conflict do nothing
  returning id into v_id;
  return v_id;
end
$$;

create or replace function register_facebook_user(p_name text, p_email text, p_facebook_id text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  insert into users (organization_id, name, email, password_hash, facebook_id, email_verified, role, terms_accepted_at)
  values (null, p_name, lower(p_email), null, p_facebook_id, true, 'manager', now())
  on conflict do nothing
  returning id into v_id;
  return v_id;
end
$$;

create or replace function social_conflict_kind(p_email text)
returns text language sql stable security definer set search_path = public as $$
  select case
    when u.role <> 'manager' then 'staff_account'
    when not u.email_verified then 'unverified'
    else 'email_taken'
  end
  from users u where lower(u.email) = lower(p_email)
$$;

grant execute on function social_conflict_kind(text) to riadpass_app;
