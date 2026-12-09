-- ============================================================================
-- 039_chat_messages.sql
-- Orange SL Workforce Attendance — Global chat / announcements
-- Workers can post messages visible to everyone or filtered by audience
-- (directors/HR/managers). Easy to extend with custom role filters.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Chat messages table
-- ---------------------------------------------------------------------------
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  author_name text,
  author_role text,
  author_avatar_url text,
  content text not null,
  visibility text not null default 'all'
    check (visibility in ('all', 'directors', 'hr_only', 'managers', 'custom')),
  recipient_roles text[] default '{}',
  is_announcement boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.chat_messages is 'Global workplace chat/announcements with visibility filtering.';
comment on column public.chat_messages.visibility is 'Who can see this message: all, directors, hr_only, managers, or custom (filtered by recipient_roles).';
comment on column public.chat_messages.is_announcement is 'Mark as announcement for styling/highlighting.';

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists idx_chat_messages_created_at on public.chat_messages(created_at desc);
create index if not exists idx_chat_messages_author_id on public.chat_messages(author_id);
create index if not exists idx_chat_messages_visibility on public.chat_messages(visibility);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_chat_messages_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_chat_messages_updated_at on public.chat_messages;
create trigger trg_chat_messages_updated_at
  before update on public.chat_messages
  for each row
  execute function public.set_chat_messages_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.chat_messages enable row level security;

-- Drop existing policies if re-running
drop policy if exists "chat_messages_select_visible" on public.chat_messages;
drop policy if exists "chat_messages_insert_authenticated" on public.chat_messages;
drop policy if exists "chat_messages_delete_own_or_admin" on public.chat_messages;
drop policy if exists "chat_messages_update_own_or_admin" on public.chat_messages;

-- Select: users can see messages based on visibility rules
create policy "chat_messages_select_visible"
  on public.chat_messages
  for select
  to authenticated
  using (
    visibility = 'all'
    OR (
      visibility = 'directors'
      AND exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.is_active = true
          and p.role in ('super_admin', 'hr_admin')
      )
    )
    OR (
      visibility = 'hr_only'
      AND exists (
        select 1
        from public.profiles p
        where p.id = auth.uid()
          and p.is_active = true
          and p.role in ('super_admin', 'hr_admin', 'hr_officer')
      )
    )
    OR (
      visibility = 'managers'
      AND exists (
        select 1
        from public.profiles p
        left join public.employees e on e.user_id = p.id
        where p.id = auth.uid()
          and p.is_active = true
          and (
            p.role in ('super_admin', 'hr_admin', 'hr_officer', 'branch_manager')
            OR e.rank in ('ceo', 'director', 'senior_manager')
          )
      )
    )
    OR (
      visibility = 'custom'
      AND (
        recipient_roles is null
        OR array_length(recipient_roles, 1) is null
        OR exists (
          select 1
          from public.profiles p
          left join public.employees e on e.user_id = p.id
          where p.id = auth.uid()
            and p.is_active = true
            and (
              p.role = any(recipient_roles)
              OR e.rank::text = any(recipient_roles)
              OR e.job_title = any(recipient_roles)
            )
        )
      )
    )
    OR author_id = auth.uid()
  );

-- Insert: any authenticated active user can post (we store author info from client/auth)
create policy "chat_messages_insert_authenticated"
  on public.chat_messages
  for insert
  to authenticated
  with check (author_id = auth.uid());

-- Update: authors can edit their own messages, admins can edit any
create policy "chat_messages_update_own_or_admin"
  on public.chat_messages
  for update
  to authenticated
  using (
    author_id = auth.uid()
    OR exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.is_active = true
        and p.role in ('super_admin', 'hr_admin')
    )
  );

-- Delete: authors can delete their own messages, admins can delete any
create policy "chat_messages_delete_own_or_admin"
  on public.chat_messages
  for delete
  to authenticated
  using (
    author_id = auth.uid()
    OR exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.is_active = true
        and p.role in ('super_admin', 'hr_admin')
    )
  );

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;
