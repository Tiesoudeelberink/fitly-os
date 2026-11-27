-- The GHL pipeline stage of each lead, so its Fitly stage can be re-derived when a stage
-- translation is corrected (without fetching from GHL again).
alter table leads add column if not exists ghl_stage_id text;
create index if not exists leads_client_stage on leads (client_id, ghl_stage_id);
