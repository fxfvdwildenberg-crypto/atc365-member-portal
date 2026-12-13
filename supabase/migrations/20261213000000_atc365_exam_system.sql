-- ATC365 exam system
create table if not exists public.exam_questions (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  prompt text not null,
  options jsonb not null,
  correct_index integer not null check (correct_index >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint exam_questions_options_array check (jsonb_typeof(options) = 'array')
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  question_count integer not null default 10,
  pass_mark numeric not null default 75,
  score numeric,
  passed boolean
);

create table if not exists public.exam_attempt_questions (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  question_id uuid not null references public.exam_questions(id),
  position integer not null,
  selected_index integer,
  unique (attempt_id, position),
  unique (attempt_id, question_id)
);

create index if not exists exam_questions_subject_active_idx
  on public.exam_questions(subject, active);
create index if not exists exam_attempts_user_started_idx
  on public.exam_attempts(user_id, started_at desc);

alter table public.exam_questions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_attempt_questions enable row level security;

-- Remove any older permissive policies. All exam data is accessed through
-- authenticated server functions using the service-role client.
do $
declare policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('exam_questions', 'exam_attempts', 'exam_attempt_questions')
  loop
    execute format('drop policy %I on %I.%I',
      policy_row.policyname, policy_row.schemaname, policy_row.tablename);
  end loop;
end
$;

-- RLS remains enabled with no client-facing policies (deny by default).

insert into public.exam_questions (subject, prompt, options, correct_index)
select v.subject, v.prompt, v.options::jsonb, v.correct_index
from (values
  ('Air Law', 'What does IFR stand for?', '["International Flight route","Instrument Flight Rules","Internal Flight Regulations"]', 1),
  ('Air Law', 'What does squawk code 7700 indicate?', '["Radio Failure","Hijacking","General Emergency"]', 2),
  ('Air Law', 'What does squawk code 7600 indicate?', '["Radio Failure","Hijacking","General Emergency"]', 0),
  ('Air Law', 'Who is responsible for the safe operation of an aircraft?', '["Air Traffic Control","The Pilot","The airport manager"]', 1),
  ('Air Law', 'What does NOTAM stand for?', '["National Traffic Manual","Notice to Air Missions","Navigation Traffic Map"]', 1),

  ('Aircraft General Knowledge', 'What is the main purpose of an aircraft’s wings?', '["To generate lift","To steer the plane"]', 0),
  ('Aircraft General Knowledge', 'What does an aircraft’s engine do?', '["Navigation","Thrust","Generate lift"]', 1),
  ('Aircraft General Knowledge', 'What is the purpose of the rudder?', '["To control yaw","To control pitch","To control engine power"]', 0),

  ('Instrumentation', 'What is the main purpose of the minimap in the game?', '["To see where you and other people are","To see your heading","To see your speed"]', 0),

  ('Performance', 'What does V1 mean?', '["Takeoff decision speed","Landing speed","Maximum cruising speed"]', 0),
  ('Performance', 'What does V2 mean?', '["Landing reference speed","Maximum operating speed","Takeoff safety speed"]', 2),

  ('Flight Planning', 'What is a flight plan?', '["A passenger list","A document describing the intended flight","A maintenance report"]', 1),
  ('Flight Planning', 'What does ETA stand for?', '["Engine temperature alert","Estimated takeoff altitude","Estimated time of arrival"]', 2),
  ('Flight Planning', 'What is an alternate aerodrome?', '["The aircraft’s home airport","Another airport that is used when needed","An airport only used for training"]', 1),

  ('Meteorology', 'What does cumulonimbus (CB) indicate?', '["Thunderstorm clouds","Clear skies","Light fog"]', 0),
  ('Meteorology', 'What is wind shear?', '["A sudden change in wind speed or direction over a short distance","A type of cloud","A change in aircraft altitude"]', 0),

  ('General Navigation', 'How many degrees are there in a full circle?', '["180°","270°","360°"]', 2),

  ('Radio Navigation', 'What does VOR stand for?', '["Very operational radar","VHF Omnidirectional Range","Visual Orientation Route"]', 1),
  ('Radio Navigation', 'What does ILS help an aircraft with?', '["Landing guidance","Fuel management","Engine starting"]', 0),

  ('Principles of Flight', 'What are the four main forces acting on an aircraft in flight?', '["Lift, weight, thrust and drag","Speed, pressure, temperature and gravity","Pitch, roll, yaw and lift"]', 0),
  ('Principles of Flight', 'What is drag?', '["A force opposing the aircraft’s movement through the air","A force pushing the aircraft upwards","The force generated by the engines"]', 0),
  ('Principles of Flight', 'What happens when the angle of attack exceeds the critical angle?', '["The aircraft stalls","The aircraft automatically accelerates","The aircraft gains unlimited lift"]', 0),

  ('Communications', 'What does the word “Roger” mean in aviation radio communication?', '["I have received all of your last transmission","I agree with your instructions","I am ready for takeoff"]', 0),
  ('Communications', 'What does “Wilco” mean?', '["Will comply","Waiting for clearance","Unable to communicate"]', 0),
  ('Communications', 'What does “Mayday” indicate?', '["Routine communication","Distress / grave and imminent danger","Weather information"]', 1)
) as v(subject, prompt, options, correct_index)
where not exists (
  select 1 from public.exam_questions q
  where q.subject = v.subject and q.prompt = v.prompt
);
