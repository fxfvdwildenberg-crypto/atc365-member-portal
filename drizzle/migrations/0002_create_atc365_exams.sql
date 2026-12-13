CREATE TABLE public.exam_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  prompt text NOT NULL,
  options jsonb NOT NULL,
  correct_index integer NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exam_questions_options_array CHECK (jsonb_typeof(options) = 'array'),
  CONSTRAINT exam_questions_correct_index_valid CHECK (correct_index >= 0 AND correct_index < jsonb_array_length(options))
);
GRANT ALL ON public.exam_questions TO service_role;
ALTER TABLE public.exam_questions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.exam_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  submitted_at timestamptz,
  score integer,
  passed boolean,
  pass_mark integer NOT NULL DEFAULT 8,
  question_count integer NOT NULL DEFAULT 10,
  CONSTRAINT exam_attempts_score_valid CHECK (score IS NULL OR (score >= 0 AND score <= question_count))
);
GRANT ALL ON public.exam_attempts TO service_role;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX exam_attempts_one_active_per_user ON public.exam_attempts (user_id) WHERE submitted_at IS NULL;
CREATE INDEX exam_attempts_user_started_idx ON public.exam_attempts (user_id, started_at DESC);

CREATE TABLE public.exam_attempt_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.exam_attempts(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.exam_questions(id),
  position integer NOT NULL,
  selected_index integer,
  UNIQUE (attempt_id, question_id),
  UNIQUE (attempt_id, position)
);
GRANT ALL ON public.exam_attempt_questions TO service_role;
ALTER TABLE public.exam_attempt_questions ENABLE ROW LEVEL SECURITY;
CREATE INDEX exam_attempt_questions_question_idx ON public.exam_attempt_questions (question_id);

INSERT INTO public.exam_questions (subject, prompt, options, correct_index) VALUES
('Air Law', 'What does IFR stand for?', '["International Flight route", "Instrument Flight Rules", "Internal Flight Regulations"]', 1),
('Air Law', 'What does squawk code 7700 indicate?', '["Radio Failure", "Hijacking", "General Emergency"]', 2),
('Air Law', 'What does squawk code 7600 indicate?', '["Radio Failure", "Hijacking", "General Emergency"]', 0),
('Air Law', 'Who is responsible for the safe operation of an aircraft?', '["Air Traffic Control", "The Pilot", "The airport manager"]', 1),
('Air Law', 'What does NOTAM stand for?', '["National Traffic Manual", "Notice to Air Missions", "Navigation Traffic Map"]', 1),
('Aircraft General Knowledge', 'What is the main purpose of an aircraft''s wings?', '["To generate lift", "To steer the plane"]', 0),
('Aircraft General Knowledge', 'What does an aircraft''s engine do?', '["Navigation", "Thrust", "Generate lift"]', 1),
('Aircraft General Knowledge', 'What is the purpose of the rudder?', '["To control yaw", "To control pitch", "To control engine power"]', 0),
('Instrumentation', 'What is the main purpose of the minimap in game?', '["To see where you and other people are", "To see your heading", "To see your speed"]', 0),
('Performance', 'What does V1 mean?', '["Takeoff decision speed", "Landing speed", "Maximum Cruising Speed"]', 0),
('Performance', 'What does V2 mean?', '["Landing reference speed", "Maximum Operating speed", "Takeoff safety speed"]', 2),
('Flight Planning', 'What is a flight plan?', '["A passenger list", "A document describing the intended flight", "A maintenance report"]', 1),
('Flight Planning', 'What does ETA stand for?', '["Engine temperature alert", "Estimated takeoff altitude", "Estimated time of arrival"]', 2),
('Flight Planning', 'What is an alternate aerodrome?', '["The aircraft''s home airport", "Another airport that is used when needed", "An airport only used for training"]', 1),
('Meteorology', 'What does cumulonimbus (CB) indicate?', '["Thunderstorm clouds", "Clear skies", "Light fog"]', 0),
('Meteorology', 'What is wind shear?', '["A sudden change in wind speed or direction over a short distance", "A type of cloud", "A change in aircraft altitude"]', 0),
('Navigation', 'How many degrees are there in a full circle?', '["180°", "270°", "360°"]', 2),
('Radio Navigation', 'What does VOR stand for?', '["Very operational radar", "VHF Omnidirectional Range", "Visual Orientation Route"]', 1),
('Radio Navigation', 'What does ILS help an aircraft with?', '["Landing guidance", "Fuel management", "Engine starting"]', 0),
('Principles of Flight', 'What are the four main forces acting on an aircraft in flight?', '["Lift, weight, thrust and drag", "Speed, pressure, temperature and gravity", "Pitch, roll, yaw and lift"]', 0),
('Principles of Flight', 'What is drag?', '["A force opposing the aircraft''s movement through the air", "A force pushing the aircraft upwards", "The force generated by the engines"]', 0),
('Principles of Flight', 'What happens when the angle of attack exceeds the critical angle?', '["The aircraft stalls", "The aircraft automatically accelerates", "The aircraft gains unlimited lift"]', 0),
('Communications', 'What does the word "Roger" mean in aviation radio communication?', '["I have received all of your last transmission", "I agree with your instructions", "I am ready for takeoff"]', 0),
('Communications', 'What does "Wilco" mean?', '["Will comply", "Waiting for clearance", "Unable to communicate"]', 0),
('Communications', 'What does "Mayday" indicate?', '["Routine communication", "Distress / grave and imminent danger", "Weather information"]', 1);