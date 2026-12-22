alter table public.exam_attempts
  add column if not exists exam_type text not null default 'pilot';

alter table public.exam_attempts
  drop constraint if exists exam_attempts_exam_type_check;

alter table public.exam_attempts
  add constraint exam_attempts_exam_type_check
  check (exam_type in ('pilot', 'atc'));
