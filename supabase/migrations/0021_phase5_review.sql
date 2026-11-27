-- Phase 5 review fixes.

-- 1. Sync coverage: the daily sync only re-reads the last days, so the newest run alone says
--    nothing about older data. range_start/range_end now describe the contiguous chain of
--    successful runs that ends at the newest data (gaps break the chain); kind and finished_at
--    still come from the newest successful run.
create or replace function latest_sync_runs()
returns table (client_id uuid, source text, kind text, finished_at timestamptz, range_start date, range_end date)
language sql stable security invoker set search_path = public as $$
  with r as (
    select s.client_id, s.source, s.range_start, s.range_end from sync_runs s
    where s.status = 'ok' and s.client_id is not null and s.range_start is not null and s.range_end is not null
  ), g as (
    select r.*, max(r.range_end) over (partition by r.client_id, r.source order by r.range_start, r.range_end
      rows between unbounded preceding and 1 preceding) as prev_end
    from r
  ), i as (
    select g.*, sum(case when g.prev_end is null or g.range_start > g.prev_end + 1 then 1 else 0 end)
      over (partition by g.client_id, g.source order by g.range_start, g.range_end) as island
    from g
  ), cov as (
    select distinct on (client_id, source) client_id, source, cs, ce from (
      select i.client_id, i.source, i.island, min(i.range_start) as cs, max(i.range_end) as ce from i group by 1, 2, 3
    ) x order by client_id, source, ce desc
  ), latest as (
    select distinct on (s.client_id, s.source) s.client_id, s.source, s.kind, s.finished_at
    from sync_runs s where s.status = 'ok' and s.client_id is not null
    order by s.client_id, s.source, s.finished_at desc
  )
  select l.client_id, l.source, l.kind, l.finished_at, c.cs, c.ce
  from latest l left join cov c on c.client_id = l.client_id and c.source = l.source
$$;

-- 2. AI results over all clients may name any client: only the author and managers read them.
drop policy if exists "read ai" on ai_outputs;
create policy "read ai" on ai_outputs for select using (
  current_role_name() is not null and (
    (client_id is not null and can_see_client(client_id))
    or (client_id is null and (created_by = auth.uid() or current_role_name() = 'manager'))
  )
);
