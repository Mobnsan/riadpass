alter table users add column google_sub text unique;
alter table users alter column password_hash drop not null;

create or replace function find_user_for_google(p_sub text, p_email text)
returns table (user_id uuid, property_id uuid, role text, name text)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  v users%rowtype;
begin
  select * into v from users u where u.google_sub = p_sub;
  if not found then
    select * into v from users u where lower(u.email) = lower(p_email) and u.google_sub is null for update;
    if not found or v.role <> 'manager' then
      return;
    end if;
    update users u set google_sub = p_sub where u.id = v.id;
    insert into audit_log (property_id, user_id, action, target_type, target_id, detail)
    values (v.property_id, v.id, 'google_linked', 'user', v.id::text, jsonb_build_object('email', p_email, 'how', 'matching email'));
  end if;
  if v.role <> 'manager' then
    return;
  end if;
  return query select v.id, v.property_id, v.role, v.name;
end
$$;

revoke all on function find_user_for_google(text, text) from public;
grant execute on function find_user_for_google(text, text) to riadpass_app;
