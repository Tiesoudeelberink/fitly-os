-- Private storage for data exports to the Softr app (JSON). Only the server key writes; the Softr
-- app reads a file through a short-lived signed link. No public access, no policies for users.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exports', 'exports', false, 10485760, array['application/json'])
on conflict (id) do nothing;
