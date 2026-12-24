-- StereoLab | Run the whole file once in the Supabase SQL Editor.
-- Passwords are managed exclusively by Supabase Auth.
begin;
create table if not exists public.course_authors (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null check (lesson_id in ('0.1','1.1','1.2','1.3','1.4','2.1','2.2','2.3','2.4','3.1','3.2','3.3','3.4','3.5','3.6','4.1','4.2','4.3','4.4','5.1','5.2','5.3','6.1','6.2','6.3','7.1','7.2','7.3')),
  slide integer not null default 0 check (slide between 0 and 2),
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create table if not exists public.course_resources (
  id uuid primary key default gen_random_uuid(),
  lesson_id text not null check (lesson_id in ('0.1','1.1','1.2','1.3','1.4','2.1','2.2','2.3','2.4','3.1','3.2','3.3','3.4','3.5','3.6','4.1','4.2','4.3','4.4','5.1','5.2','5.3','6.1','6.2','6.3','7.1','7.2','7.3')),
  title text not null check (length(trim(title)) between 1 and 120),
  url text not null check (url like 'https://%' and length(url) <= 4000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists course_resources_lesson_idx on public.course_resources(lesson_id);
create table if not exists public.resource_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_id uuid not null references public.course_resources(id) on delete cascade,
  done boolean not null default false,
  primary key (user_id, resource_id)
);
alter table public.course_authors enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.course_resources enable row level security;
alter table public.resource_progress enable row level security;

revoke all on table public.course_authors, public.lesson_progress, public.course_resources, public.resource_progress from anon, authenticated;
grant select on public.course_authors to authenticated;
grant select, insert, update, delete on public.lesson_progress, public.resource_progress to authenticated;
grant select, insert, delete on public.course_resources to authenticated;

-- An ordinary learner can never read or change another user's progress.
drop policy if exists "own_author_membership" on public.course_authors;
create policy "own_author_membership" on public.course_authors for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own_lesson_progress" on public.lesson_progress;
create policy "own_lesson_progress" on public.lesson_progress for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own_resource_progress" on public.resource_progress;
create policy "own_resource_progress" on public.resource_progress for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "read_course_resources" on public.course_resources;
create policy "read_course_resources" on public.course_resources for select to authenticated using (true);

drop policy if exists "author_insert_resources" on public.course_resources;
create policy "author_insert_resources" on public.course_resources for insert to authenticated with check (
  created_by = (select auth.uid()) and
  exists (select 1 from public.course_authors where user_id = (select auth.uid()))
);
drop policy if exists "author_delete_resources" on public.course_resources;
create policy "author_delete_resources" on public.course_resources for delete to authenticated using (
  exists (select 1 from public.course_authors where user_id = (select auth.uid()))
);
commit;

-- Author rights are NOT assigned automatically.
-- After registering YOUR email account in the published course, run this separately:
-- insert into public.course_authors (user_id)
-- select id from auth.users where email = 'your-email@example.com'
-- on conflict do nothing;
