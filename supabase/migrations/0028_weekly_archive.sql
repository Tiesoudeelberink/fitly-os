-- Weekly Intelligence, phase 1: the archive of week updates. A week update gets its number in the
-- collaboration, where it came from (written in the app, or imported from an earlier document) and the
-- figures it reported at the time, so later data can be compared with what the client was told.
-- Additive only; existing updates keep working.
alter table client_updates add column if not exists update_number int;
alter table client_updates add column if not exists source text not null default 'app';
alter table client_updates add column if not exists reported_spend numeric(12,2);
alter table client_updates add column if not exists reported_leads int;
create unique index if not exists client_updates_number on client_updates (client_id, kind, update_number) where update_number is not null;
