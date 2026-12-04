-- Caelune initial backend schema
-- Run in Supabase SQL Editor. Never expose the service_role key in the app.
create extension if not exists pgcrypto;

create table if not exists public.couple_spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our Space' check (char_length(name) between 1 and 60),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.couple_members (
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (space_id, user_id),
  unique (user_id)
);

create table if not exists public.couple_invites (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  code_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '',
  memory_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memory_media (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  memory_id uuid not null references public.memories(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  media_type text not null check (media_type in ('image', 'video')),
  created_at timestamptz not null default now()
);

create table if not exists public.love_notes (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid references auth.users(id) on delete set null,
  title text not null default '',
  body text not null check (char_length(body) between 1 and 10000),
  created_at timestamptz not null default now()
);

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null check (char_length(body) between 1 and 20000),
  entry_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memory_locations (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  notes text not null default '',
  visited_on date,
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  created_at timestamptz not null default now()
);

create table if not exists public.time_capsules (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null check (char_length(body) between 1 and 20000),
  unlock_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (unlock_at > created_at)
);

create index if not exists memories_space_date_idx on public.memories(space_id, memory_date desc);
create index if not exists journal_space_date_idx on public.journal_entries(space_id, entry_date desc);
create index if not exists locations_space_idx on public.memory_locations(space_id);
create index if not exists capsules_space_unlock_idx on public.time_capsules(space_id, unlock_at);

create or replace function public.is_couple_member(p_space_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.couple_members cm where cm.space_id = p_space_id and cm.user_id = auth.uid()); $$;
revoke all on function public.is_couple_member(uuid) from public;
grant execute on function public.is_couple_member(uuid) to authenticated;

-- Lock the parent row so concurrent invite redemptions cannot add a third member.
create or replace function public.enforce_two_members()
returns trigger language plpgsql security definer set search_path = public
as $$
declare member_count integer;
begin
  perform 1 from public.couple_spaces where id = new.space_id for update;
  select count(*) into member_count from public.couple_members where space_id = new.space_id;
  if member_count >= 2 then raise exception 'This Caelune space already has two members'; end if;
  return new;
end; $$;
drop trigger if exists couple_members_two_only on public.couple_members;
create trigger couple_members_two_only before insert on public.couple_members for each row execute function public.enforce_two_members();

create or replace function public.create_couple_space(p_name text default 'Our Space')
returns uuid language plpgsql security definer set search_path = public
as $$
declare new_space_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if exists (select 1 from public.couple_members where user_id = auth.uid()) then raise exception 'This account already belongs to a Caelune space'; end if;
  insert into public.couple_spaces(name, created_by) values (coalesce(nullif(trim(p_name), ''), 'Our Space'), auth.uid()) returning id into new_space_id;
  insert into public.couple_members(space_id, user_id, role) values (new_space_id, auth.uid(), 'owner');
  return new_space_id;
end; $$;

create or replace function public.create_couple_invite(p_space_id uuid)
returns table(invite_code text, expires_at timestamptz)
language plpgsql security definer set search_path = public
as $$
declare raw_code text; expiry timestamptz := now() + interval '48 hours'; current_members integer;
begin
  if auth.uid() is null or not public.is_couple_member(p_space_id) then raise exception 'You are not a member of this Caelune space'; end if;
  select count(*) into current_members from public.couple_members where space_id = p_space_id;
  if current_members >= 2 then raise exception 'This space already has two members'; end if;
  raw_code := upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 10));
  insert into public.couple_invites(space_id, code_hash, created_by, expires_at) values (p_space_id, encode(digest(raw_code, 'sha256'), 'hex'), auth.uid(), expiry);
  return query select raw_code, expiry;
end; $$;

create or replace function public.accept_couple_invite(p_code text)
returns uuid language plpgsql security definer set search_path = public
as $$
declare invite_row public.couple_invites%rowtype; member_count integer;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if exists (select 1 from public.couple_members where user_id = auth.uid()) then raise exception 'This account already belongs to a Caelune space'; end if;
  select * into invite_row from public.couple_invites
    where code_hash = encode(digest(upper(trim(p_code)), 'sha256'), 'hex') and accepted_at is null and expires_at > now()
    for update;
  if invite_row.id is null then raise exception 'Invite code is invalid, expired, or already used'; end if;
  perform 1 from public.couple_spaces where id = invite_row.space_id for update;
  select count(*) into member_count from public.couple_members where space_id = invite_row.space_id;
  if member_count >= 2 then raise exception 'This Caelune space already has two members'; end if;
  insert into public.couple_members(space_id, user_id, role) values (invite_row.space_id, auth.uid(), 'member');
  update public.couple_invites set accepted_at = now() where id = invite_row.id;
  return invite_row.space_id;
end; $$;

revoke all on function public.create_couple_space(text) from public;
revoke all on function public.create_couple_invite(uuid) from public;
revoke all on function public.accept_couple_invite(text) from public;
grant execute on function public.create_couple_space(text) to authenticated;
grant execute on function public.create_couple_invite(uuid) to authenticated;
grant execute on function public.accept_couple_invite(text) to authenticated;

alter table public.couple_spaces enable row level security;
alter table public.couple_members enable row level security;
alter table public.couple_invites enable row level security;
alter table public.memories enable row level security;
alter table public.memory_media enable row level security;
alter table public.love_notes enable row level security;
alter table public.journal_entries enable row level security;
alter table public.memory_locations enable row level security;
alter table public.time_capsules enable row level security;

create policy "members can read own space" on public.couple_spaces for select to authenticated using (public.is_couple_member(id));
create policy "members can read own membership" on public.couple_members for select to authenticated using (public.is_couple_member(space_id));
-- Invite records are inaccessible directly; use the RPC functions.

create policy "members can read memories" on public.memories for select to authenticated using (public.is_couple_member(space_id));
create policy "members can add memories" on public.memories for insert to authenticated with check (public.is_couple_member(space_id) and created_by = auth.uid());
create policy "members can update memories" on public.memories for update to authenticated using (public.is_couple_member(space_id)) with check (public.is_couple_member(space_id));
create policy "members can delete memories" on public.memories for delete to authenticated using (public.is_couple_member(space_id));

create policy "members can read media metadata" on public.memory_media for select to authenticated using (public.is_couple_member(space_id));
create policy "members can add media metadata" on public.memory_media for insert to authenticated with check (public.is_couple_member(space_id) and uploaded_by = auth.uid());
create policy "members can delete media metadata" on public.memory_media for delete to authenticated using (public.is_couple_member(space_id));

create policy "members can read love notes" on public.love_notes for select to authenticated using (public.is_couple_member(space_id));
create policy "members can add love notes" on public.love_notes for insert to authenticated with check (public.is_couple_member(space_id) and author_id = auth.uid());
create policy "authors can update love notes" on public.love_notes for update to authenticated using (author_id = auth.uid() and public.is_couple_member(space_id)) with check (author_id = auth.uid() and public.is_couple_member(space_id));
create policy "authors can delete love notes" on public.love_notes for delete to authenticated using (author_id = auth.uid() and public.is_couple_member(space_id));

create policy "members can read journal" on public.journal_entries for select to authenticated using (public.is_couple_member(space_id));
create policy "members can add journal" on public.journal_entries for insert to authenticated with check (public.is_couple_member(space_id) and author_id = auth.uid());
create policy "authors can update journal" on public.journal_entries for update to authenticated using (author_id = auth.uid() and public.is_couple_member(space_id)) with check (author_id = auth.uid() and public.is_couple_member(space_id));
create policy "authors can delete journal" on public.journal_entries for delete to authenticated using (author_id = auth.uid() and public.is_couple_member(space_id));

create policy "members can read locations" on public.memory_locations for select to authenticated using (public.is_couple_member(space_id));
create policy "members can add locations" on public.memory_locations for insert to authenticated with check (public.is_couple_member(space_id) and created_by = auth.uid());
create policy "members can update locations" on public.memory_locations for update to authenticated using (public.is_couple_member(space_id)) with check (public.is_couple_member(space_id));
create policy "members can delete locations" on public.memory_locations for delete to authenticated using (public.is_couple_member(space_id));

-- Capsule contents are hidden from BOTH members until the unlock timestamp.
create policy "capsules visible only after unlock" on public.time_capsules for select to authenticated using (public.is_couple_member(space_id) and unlock_at <= now());
create policy "members can create future capsules" on public.time_capsules for insert to authenticated with check (public.is_couple_member(space_id) and created_by = auth.uid() and unlock_at > now());
create policy "creator can delete capsule" on public.time_capsules for delete to authenticated using (created_by = auth.uid() and public.is_couple_member(space_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('couple-media', 'couple-media', false, 52428800, array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime'])
on conflict (id) do update set public = false;
create policy "couple members read own media files" on storage.objects for select to authenticated using (bucket_id = 'couple-media' and public.is_couple_member((storage.foldername(name))[1]::uuid));
create policy "couple members upload own media files" on storage.objects for insert to authenticated with check (bucket_id = 'couple-media' and public.is_couple_member((storage.foldername(name))[1]::uuid));
create policy "couple members delete own media files" on storage.objects for delete to authenticated using (bucket_id = 'couple-media' and public.is_couple_member((storage.foldername(name))[1]::uuid));
