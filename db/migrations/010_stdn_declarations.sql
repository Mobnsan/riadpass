alter table guests add column declared_by uuid references users(id) on delete set null;

create index guests_property_declared on guests (property_id, declared_at desc) where status = 'declared';
