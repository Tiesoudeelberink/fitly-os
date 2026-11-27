-- Media buyers may label their own clients' creatives (tags, Drive link) without write access to
-- the rest of the ad: this function changes only those two fields, after checking access.
create or replace function set_creative_labels(p_ad uuid, p_tags text[], p_drive_url text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  select client_id into cid from ads where id = p_ad;
  if cid is null or current_role_name() not in ('manager', 'media_buyer') or not can_see_client(cid) then
    return false;
  end if;
  update ads set
    tags = (select coalesce(array_agg(distinct lower(trim(t)) order by lower(trim(t))), '{}')
            from unnest(p_tags) t where length(trim(t)) between 1 and 40),
    drive_url = nullif(trim(p_drive_url), ''),
    updated_at = now()
  where id = p_ad;
  return true;
end $$;
grant execute on function set_creative_labels(uuid, text[], text) to authenticated;

-- Daily figures of one ad (live over import).
create or replace function ad_daily_stats(p_ad uuid)
returns table (date date, spend numeric, impressions integer, clicks integer, leads integer)
language sql stable security invoker set search_path = public as $$
  select distinct on (date) date, spend, impressions, clicks, leads
  from ad_stats_daily where ad_id = p_ad
  order by date, (source = 'live') desc
$$;
grant execute on function ad_daily_stats(uuid) to authenticated, service_role;
