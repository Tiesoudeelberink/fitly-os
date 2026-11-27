-- Private bucket for creative thumbnails. Meta's image links expire after a few days, so the app
-- stores a copy; it is only served through the app after checking the viewer may see the ad.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('creatives', 'creatives', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
