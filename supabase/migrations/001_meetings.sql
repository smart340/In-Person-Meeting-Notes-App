create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  audio_url text,
  status text not null default 'pending' check (status in ('pending', 'processed')),
  transcript text,
  summary text,
  created_at timestamptz not null default now()
);

alter table public.meetings enable row level security;

create policy "Users can read own meetings"
  on public.meetings for select
  using (auth.uid() = user_id);

create policy "Users can insert own meetings"
  on public.meetings for insert
  with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('recordings', 'recordings', true)
on conflict (id) do nothing;

create policy "Users can upload to own folder"
  on storage.objects for insert
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Public read for recordings"
  on storage.objects for select
  using (bucket_id = 'recordings');
