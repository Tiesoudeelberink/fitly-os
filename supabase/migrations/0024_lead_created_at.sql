-- The moment a lead came in (GHL opportunity createdAt), for the time to the first call. lead_date
-- stays the calendar day used everywhere else. Additive only.
alter table leads add column if not exists ghl_created_at timestamptz;
