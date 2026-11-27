-- Fixes from the phase 4 review.

-- Which creative a stored thumbnail belongs to, so a changed creative gets a new image.
alter table ads add column if not exists thumbnail_creative_id text;
update ads set thumbnail_creative_id = creative_id where thumbnail_path is not null and thumbnail_creative_id is null;

-- A battle may only be changed to ads its author may see.
drop policy if exists "team edits battles" on creative_battles;
create policy "team edits battles" on creative_battles for update
  using (current_role_name() = 'manager' or created_by = auth.uid())
  with check ((current_role_name() = 'manager' or created_by = auth.uid()) and can_see_ads(ad_ids));

-- Search: filter by client inside the query (before the limit) and leave demo clients out.
drop function if exists search_knowledge(text);
create or replace function search_knowledge(p_query text, p_client uuid default null)
returns table (kind text, id uuid, client_id uuid, title text, snippet text, rank real, created date)
language sql stable security invoker set search_path = public as $$
  with q as (select websearch_to_tsquery('dutch', p_query) as tsq),
  demo as (select id from clients where is_demo)
  select * from (
    select 'kennis'::text, k.id, k.client_id, k.title,
      ts_headline('dutch', coalesce(k.body, ''), q.tsq, 'MaxWords=30, MinWords=12'),
      ts_rank(to_tsvector('dutch', k.title || ' ' || coalesce(k.body, '') || ' ' || array_to_string(k.tags, ' ')), q.tsq),
      k.created_at::date
    from knowledge_items k, q
    where to_tsvector('dutch', k.title || ' ' || coalesce(k.body, '') || ' ' || array_to_string(k.tags, ' ')) @@ q.tsq
      and (p_client is null or k.client_id = p_client or k.client_id is null)
      and (k.client_id is null or k.client_id not in (select id from demo))
    union all
    select 'creative', a.id, a.client_id, coalesce(nullif(a.headline, ''), a.name),
      ts_headline('dutch', coalesce(a.body, ''), q.tsq, 'MaxWords=30, MinWords=12'),
      ts_rank(to_tsvector('dutch', a.name || ' ' || coalesce(a.headline, '') || ' ' || coalesce(a.body, '') || ' ' || array_to_string(a.tags, ' ')), q.tsq),
      a.started_on
    from ads a, q
    where to_tsvector('dutch', a.name || ' ' || coalesce(a.headline, '') || ' ' || coalesce(a.body, '') || ' ' || array_to_string(a.tags, ' ')) @@ q.tsq
      and (p_client is null or a.client_id = p_client) and a.client_id not in (select id from demo)
    union all
    select 'logboek', l.id, l.client_id, l.title,
      ts_headline('dutch', coalesce(l.details, ''), q.tsq, 'MaxWords=30, MinWords=12'),
      ts_rank(to_tsvector('dutch', l.title || ' ' || coalesce(l.details, '')), q.tsq),
      l.happened_on
    from activity_log l, q
    where to_tsvector('dutch', l.title || ' ' || coalesce(l.details, '')) @@ q.tsq
      and (p_client is null or l.client_id = p_client) and l.client_id not in (select id from demo)
    union all
    select 'script', c.id, c.client_id, c.title,
      ts_headline('dutch', coalesce(c.script, ''), q.tsq, 'MaxWords=30, MinWords=12'),
      ts_rank(to_tsvector('dutch', c.title || ' ' || coalesce(c.script, '') || ' ' || coalesce(c.hook, '') || ' ' || coalesce(c.angle, '')), q.tsq),
      c.created_at::date
    from content_items c, q
    where to_tsvector('dutch', c.title || ' ' || coalesce(c.script, '') || ' ' || coalesce(c.hook, '') || ' ' || coalesce(c.angle, '')) @@ q.tsq
      and (p_client is null or c.client_id = p_client) and c.client_id not in (select id from demo)
  ) r
  order by 6 desc
  limit 100
$$;
grant execute on function search_knowledge(text, uuid) to authenticated, service_role;
