create table ui_translations (
  scope text not null check (scope in ('guest', 'staff')),
  language text not null check (language ~ '^[a-z]{2,3}$'),
  source_hash text not null,
  strings jsonb not null,
  created_at timestamptz not null default now(),
  primary key (scope, language)
);

grant select, insert, update on ui_translations to riadpass_app;

alter table users drop constraint if exists users_ui_language_check;
alter table users add constraint users_ui_language_check check (ui_language ~ '^[a-z]{2,3}$');

create or replace function set_ui_language(p_user uuid, p_language text) returns void
language sql volatile security definer set search_path = public as $$
  update users set ui_language = p_language where id = p_user and p_language ~ '^[a-z]{2,3}$'
$$;

alter table checkin_sessions add constraint checkin_sessions_language_check check (language ~ '^[a-z]{2,3}$') not valid;

alter table properties
  add column kind text not null default 'riad' check (kind in ('riad', 'hotel', 'guest_house', 'dar', 'kasbah', 'villa', 'apartment', 'hostel', 'camp', 'other')),
  add column description text not null default '' check (char_length(description) <= 1200),
  add column rooms integer check (rooms is null or rooms between 1 and 1000),
  add column check_in_from text not null default '' check (check_in_from = '' or check_in_from ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column check_out_until text not null default '' check (check_out_until = '' or check_out_until ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column email text not null default '' check (char_length(email) <= 254),
  add column website text not null default '' check (char_length(website) <= 300),
  add column whatsapp text not null default '' check (char_length(whatsapp) <= 40),
  add column wifi_name text not null default '' check (char_length(wifi_name) <= 64),
  add column wifi_password text not null default '' check (char_length(wifi_password) <= 64),
  add column house_rules text not null default '' check (char_length(house_rules) <= 1500),
  add column amenities text[] not null default '{}';
