-- ATC365 exam database tables.
-- The exam server functions use the service-role client; RLS stays enabled
-- without client-side policies so answer keys are never exposed to members.

create table if not exists public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  prompt text not null,
  options jsonb not null,
  correct_index integer not null check (correct_index >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint exam_questions_subject_prompt_key unique (subject, prompt)
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  pass_mark integer not null default 75 check (pass_mark between 0 and 100),
  question_count integer not null default 10 check (question_count > 0),
  score integer check (score between 0 and 100),
  passed boolean,
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);

create table if not exists public.exam_attempt_questions (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  question_id uuid not null references public.exam_questions(id),
  position integer not null check (position >= 0),
  selected_index integer check (selected_index >= 0),
  constraint exam_attempt_questions_attempt_position_key unique (attempt_id, position),
  constraint exam_attempt_questions_attempt_question_key unique (attempt_id, question_id)
);

create index if not exists exam_attempts_user_id_idx
  on public.exam_attempts(user_id);

create index if not exists exam_attempt_questions_attempt_id_idx
  on public.exam_attempt_questions(attempt_id);

create index if not exists exam_attempt_questions_question_id_idx
  on public.exam_attempt_questions(question_id);

alter table public.exam_questions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_attempt_questions enable row level security;

revoke all on table public.exam_questions from anon, authenticated;
revoke all on table public.exam_attempts from anon, authenticated;
revoke all on table public.exam_attempt_questions from anon, authenticated;

grant all privileges on table public.exam_questions to service_role;
grant all privileges on table public.exam_attempts to service_role;
grant all privileges on table public.exam_attempt_questions to service_role;

-- Make the new tables visible to PostgREST immediately.
notify pgrst, 'reload schema';
