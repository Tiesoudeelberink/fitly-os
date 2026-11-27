-- Private bucket for historical Performance Report PDFs. Files are only reached through the
-- app's server, which checks the viewer's access to the client first.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 4194304, array['application/pdf'])
on conflict (id) do nothing;
