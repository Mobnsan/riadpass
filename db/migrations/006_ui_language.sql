alter table users add column ui_language text not null default 'fr' check (ui_language in ('fr', 'en', 'ar'));

drop function staff_context(uuid, uuid);
create function staff_context(p_user uuid, p_property uuid)
returns table (
  user_id uuid, name text, email text, email_verified boolean, role text, must_change_password boolean, has_password boolean,
  organization_id uuid, organization_name text, suspended boolean, property_id uuid, property_count integer, ui_language text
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
    u.ui_language
  from u left join organizations o on o.id = u.organization_id
$$;

create or replace function set_ui_language(p_user uuid, p_language text) returns void
language sql volatile security definer set search_path = public as $$
  update users set ui_language = p_language where id = p_user and p_language in ('fr', 'en', 'ar')
$$;

revoke all on function staff_context(uuid, uuid) from public;
revoke all on function set_ui_language(uuid, text) from public;
grant execute on function staff_context(uuid, uuid) to riadpass_app;
grant execute on function set_ui_language(uuid, text) to riadpass_app;
