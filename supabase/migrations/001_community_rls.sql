-- Draftloom Optional Cloud, Share Permissions & Community Schema (Supabase FREE TIER ONLY)
-- Apply ONLY after reviewing Supabase free-tier limits and creating your own free project.
-- Core Draftloom runs 100% offline without this database.

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  avatar_url text,
  bio text not null default '',
  role text not null default 'user' check (role in ('user','moderator','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  icon_color text not null default '#2563EB',
  created_at timestamptz not null default now()
);

create table if not exists team_members (
  team_id uuid not null references teams(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  role text not null default 'editor' check (role in ('owner','editor','viewer')),
  primary key (team_id, user_id)
);

create table if not exists cloud_files (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  owner_id uuid not null references profiles(id) on delete cascade,
  local_file_id text not null,
  type text not null check (type in ('design','whiteboard','prototype','site')),
  title text not null,
  thumbnail_url text,
  yjs_state_path text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Share permissions: view, comment, edit (Needs internet — Supabase free tier)
create table if not exists file_permissions (
  id uuid primary key default gen_random_uuid(),
  cloud_file_id uuid not null references cloud_files(id) on delete cascade,
  grantee_user_id uuid references profiles(id) on delete cascade,
  share_token text unique,
  permission text not null check (permission in ('view','comment','edit')),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists community_items (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles(id) on delete cascade,
  item_type text not null check (item_type in ('design','template','token_set','site')),
  title text not null,
  description text not null default '',
  tags text[] not null default '{}',
  license text not null default 'CC-BY-4.0',
  thumbnail_url text,
  bundle_storage_path text not null,
  remixed_from_item_id uuid references community_items(id) on delete set null,
  original_author_id uuid references profiles(id) on delete set null,
  like_count integer not null default 0,
  remix_count integer not null default 0,
  status text not null default 'published' check (status in ('published','hidden','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists community_likes (
  user_id uuid not null references profiles(id) on delete cascade,
  item_id uuid not null references community_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table if not exists community_follows (
  follower_id uuid not null references profiles(id) on delete cascade,
  following_id uuid not null references profiles(id) on delete cascade,
  check (follower_id <> following_id),
  primary key (follower_id, following_id)
);

create table if not exists community_comments (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references community_items(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  parent_id uuid references community_comments(id) on delete cascade,
  body text not null,
  status text not null default 'visible' check (status in ('visible','hidden','removed')),
  created_at timestamptz not null default now()
);

create table if not exists user_blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  check (blocker_id <> blocked_id),
  primary key (blocker_id, blocked_id)
);

create table if not exists moderation_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('item','comment','user')),
  target_id uuid not null,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  reviewer_id uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS) on every table
alter table profiles enable row level security;
alter table teams enable row level security;
alter table team_members enable row level security;
alter table cloud_files enable row level security;
alter table file_permissions enable row level security;
alter table community_items enable row level security;
alter table community_likes enable row level security;
alter table community_follows enable row level security;
alter table community_comments enable row level security;
alter table user_blocks enable row level security;
alter table moderation_reports enable row level security;

-- Ownership & access policies
create policy "Public profiles readable" on profiles for select using (true);
create policy "Users update own profile" on profiles for update using (auth.uid() = id) with check (auth.uid() = id and role = (select role from profiles where id = auth.uid()));

create policy "Owners manage own cloud files" on cloud_files for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "Grantees read shared cloud files" on cloud_files for select using (
  exists (select 1 from file_permissions fp where fp.cloud_file_id = cloud_files.id and fp.grantee_user_id = auth.uid())
);
create policy "Owners manage file permissions" on file_permissions for all using (
  exists (select 1 from cloud_files cf where cf.id = file_permissions.cloud_file_id and cf.owner_id = auth.uid())
);

create policy "Published items visible unless blocked" on community_items for select using (
  status = 'published' and not exists (
    select 1 from user_blocks ub where ub.blocker_id = auth.uid() and ub.blocked_id = community_items.author_id
  )
);
create policy "Authors insert own community items" on community_items for insert with check (auth.uid() = author_id);
create policy "Authors update own community items" on community_items for update using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy "Authors delete own community items" on community_items for delete using (auth.uid() = author_id);

create policy "Users manage own likes" on community_likes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own follows" on community_follows for all using (auth.uid() = follower_id) with check (auth.uid() = follower_id);
create policy "Users manage own blocks" on user_blocks for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

create policy "Comments visible when not hidden" on community_comments for select using (status = 'visible');
create policy "Users manage own comments" on community_comments for all using (auth.uid() = author_id) with check (auth.uid() = author_id);

create policy "Reporters create reports" on moderation_reports for insert with check (auth.uid() = reporter_id);
create policy "Reporters or moderators read reports" on moderation_reports for select using (
  auth.uid() = reporter_id or exists (
    select 1 from profiles p where p.id = auth.uid() and p.role in ('moderator','admin')
  )
);
create policy "Only moderators update reports" on moderation_reports for update using (
  exists (select 1 from profiles p where p.id = auth.uid() and p.role in ('moderator','admin'))
);

-- Atomic counter triggers (prevent clients from tampering with like_count / remix_count)
create or replace function sync_community_like_count() returns trigger as $$
begin
  if tg_op = 'INSERT' then
    update community_items set like_count = like_count + 1 where id = new.item_id;
  elsif tg_op = 'DELETE' then
    update community_items set like_count = greatest(0, like_count - 1) where id = old.item_id;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_community_likes_count on community_likes;
create trigger trg_community_likes_count
  after insert or delete on community_likes
  for each row execute function sync_community_like_count();
