create table property_photos (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  storage_key text not null unique,
  content_type text not null check (content_type in ('image/webp', 'image/jpeg', 'image/png')),
  width integer not null check (width between 1 and 10000),
  height integer not null check (height between 1 and 10000),
  bytes integer not null check (bytes between 1 and 10000000),
  position integer not null default 0,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index property_photos_property on property_photos (property_id, position, created_at);

alter table property_photos enable row level security;

create policy photo_access on property_photos for all
  using (
    property_id = current_property_id()
    or exists (select 1 from properties p where p.id = property_id and p.organization_id = current_org_id())
  )
  with check (exists (select 1 from properties p where p.id = property_id and p.organization_id = current_org_id()));

grant select, insert, update, delete on property_photos to riadpass_app;
