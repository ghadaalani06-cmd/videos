-- Run in Supabase SQL Editor.
-- Creates a private bucket for user-owned video recordings.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recordings', 'recordings', false, 1073741824, array['video/webm', 'video/mp4', 'application/octet-stream'])
on conflict (id) do update set
  public = false,
  file_size_limit = 1073741824,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can view their own recordings" on storage.objects;
create policy "Users can view their own recordings"
on storage.objects for select to authenticated
using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can upload their own recordings" on storage.objects;
create policy "Users can upload their own recordings"
on storage.objects for insert to authenticated
with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete their own recordings" on storage.objects;
create policy "Users can delete their own recordings"
on storage.objects for delete to authenticated
using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
