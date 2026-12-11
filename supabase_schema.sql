-- MedTrack database schema
-- Run this script in Supabase > SQL Editor.
-- Tables are prefixed with mt_ so the app can share a Supabase project with
-- other apps (this project also hosts the study-planner tables). Row Level
-- Security keeps every user's rows private to that user.
create extension if not exists "pgcrypto";

create table if not exists public.mt_subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  system_type text,
  created_at timestamptz not null default now()
);

create table if not exists public.mt_lectures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.mt_subjects(id) on delete cascade,
  title text not null,
  status text not null default 'new' check (status in ('new','progress','review','done')),
  created_at timestamptz not null default now()
);

create table if not exists public.mt_schedule_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  event_type text not null default 'محاضرة',
  event_date date not null,
  start_time time,
  created_at timestamptz not null default now()
);

create table if not exists public.mt_study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject_name text,
  due_date date,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.mt_exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  subject_name text,
  exam_date date not null,
  created_at timestamptz not null default now()
);

alter table public.mt_subjects enable row level security;
alter table public.mt_lectures enable row level security;
alter table public.mt_schedule_events enable row level security;
alter table public.mt_study_tasks enable row level security;
alter table public.mt_exams enable row level security;

grant select, insert, update, delete on public.mt_subjects to authenticated;
grant select, insert, update, delete on public.mt_lectures to authenticated;
grant select, insert, update, delete on public.mt_schedule_events to authenticated;
grant select, insert, update, delete on public.mt_study_tasks to authenticated;
grant select, insert, update, delete on public.mt_exams to authenticated;

drop policy if exists "MedTrack users manage their own subjects" on public.mt_subjects;
drop policy if exists "MedTrack users manage their own lectures" on public.mt_lectures;
drop policy if exists "MedTrack users manage their own schedule" on public.mt_schedule_events;
drop policy if exists "MedTrack users manage their own tasks" on public.mt_study_tasks;
drop policy if exists "MedTrack users manage their own exams" on public.mt_exams;

create policy "MedTrack users manage their own subjects" on public.mt_subjects for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "MedTrack users manage their own lectures" on public.mt_lectures for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "MedTrack users manage their own schedule" on public.mt_schedule_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "MedTrack users manage their own tasks" on public.mt_study_tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "MedTrack users manage their own exams" on public.mt_exams for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
