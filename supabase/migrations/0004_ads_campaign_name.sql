-- Campaign name on ads (Meta campaign IDs are not always known for historical ads).
alter table ads add column if not exists campaign_name text;
