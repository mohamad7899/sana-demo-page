-- SanaDemo private gallery storage
-- Run this in Supabase SQL Editor as project owner.
-- This creates private storage and an admin-readable metadata table.
-- It intentionally does NOT allow anonymous/public uploads or reads.
-- A trusted Edge Function will perform approved, owner-confirmed uploads.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'device-gallery',
  'device-gallery',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp','image/heic','image/heif']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.device_gallery_uploads (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.device_access_requests(id) on delete cascade,
  object_path text not null unique,
  original_name text not null,
  mime_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 10485760),
  uploaded_at timestamptz not null default now()
);

alter table public.device_gallery_uploads enable row level security;

drop policy if exists "Admins can view device gallery metadata"
on public.device_gallery_uploads;

create policy "Admins can view device gallery metadata"
on public.device_gallery_uploads
for select
to authenticated
using (
  exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
  )
);

grant select on public.device_gallery_uploads to authenticated;

-- Only the trusted Edge Function (service role) may create metadata rows.
-- Do not add anon/authenticated INSERT policies to this table.

drop policy if exists "Admins can view private device gallery files"
on storage.objects;

create policy "Admins can view private device gallery files"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'device-gallery'
  and exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
  )
);

-- No public SELECT, anonymous INSERT, or authenticated INSERT policy is created.
