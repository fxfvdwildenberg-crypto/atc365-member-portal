import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { syncDiscordExamRoles } from "@/lib/discord-exam-roles";

async function assignS1DiscordRole(discordId: string): Promise<boolean> {
  const botToken = process.env["DISCORD_BOT_TOKEN"];
  const guildId = process.env["DISCORD_GUILD_ID"] || "1490740444466909184";
  const roleId = "1493256521772044470";
  if (!botToken) {
    console.error("[ATC365 exam] DISCORD_BOT_TOKEN is not configured; S1 Discord role was not assigned.");
    return false;
  }
  try {
    const response = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordId)}/roles/${encodeURIComponent(roleId)}`,
      { method: "PUT", headers: { Authorization: `Bot ${botToken}`, "Content-Length": "0" } },
    );
    if (!response.ok) {
      console.error("[ATC365 exam] S1 Discord role assignment failed:", response.status, (await response.text()).slice(0, 500));
      return false;
    }
    return true;
  } catch (error) {
    console.error("[ATC365 exam] S1 Discord role assignment request failed:", error);
    return false;
  }
}

// Reproducible per-attempt option order; grading rebuilds the same order server-side.
function optionOrder(questionId: string, attemptId: string, count: number): number[] {
  let seed = 2166136261;
  for (const char of `${attemptId}:${questionId}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    const j = (seed >>> 0) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const ATC_QUESTION_BANK = [
  { subject: "Phraseology", prompt: "A pilot reads back a clearance with an incorrect runway. What should the controller do?", options: ["Accept it if the rest is correct", "Correct the readback and obtain a correct readback", "Immediately cancel the flight plan"], correct_index: 1, explanation: "A safety-critical readback error must be corrected so both parties share the same understanding." },
  { subject: "Phraseology", prompt: "Which transmission is the clearest way to issue a heading?", options: ["Turn a bit left", "Turn left heading two four zero", "Go roughly southwest"], correct_index: 1, explanation: "Use concise, unambiguous phraseology and state the three-digit heading." },
  { subject: "Phraseology", prompt: "What does 'stand by' mean?", options: ["The aircraft is cleared to proceed", "Wait; the controller will call you back", "The transmission was not received"], correct_index: 1, explanation: "'Stand by' instructs the recipient to wait; it is not a clearance." },
  { subject: "Phraseology", prompt: "A pilot reports 'unable' to comply with an instruction. What is the best response?", options: ["Repeat the same instruction louder", "Ask the reason and coordinate an alternative", "Ignore the report"], correct_index: 1, explanation: "Understand the limitation and agree on a safe, workable alternative." },
  { subject: "Phraseology", prompt: "Which item should normally be included in a traffic information call?", options: ["Traffic position, distance, direction/relative bearing and relevant level", "Only the aircraft registration", "The controller's opinion of the pilot"], correct_index: 0, explanation: "Useful traffic information is concise and describes where the traffic is relative to the recipient." },
  { subject: "Separation", prompt: "Two aircraft are converging at the same level. What is the controller's priority?", options: ["Keep the faster aircraft ahead", "Identify the conflict early and ensure applicable separation", "Wait until the pilots report seeing each other"], correct_index: 1, explanation: "Controllers must anticipate conflicts and maintain the separation standard applicable to their airspace and simulation rules." },
  { subject: "Separation", prompt: "What is vertical separation?", options: ["Distance between aircraft measured by altitude/level", "Distance between two runways", "Time between radio calls"], correct_index: 0, explanation: "Vertical separation is based on assigned altitude or flight level." },
  { subject: "Separation", prompt: "Why should a controller consider wake turbulence?", options: ["It changes radio range", "A preceding aircraft can leave turbulence that affects a following aircraft", "It determines the aircraft callsign"], correct_index: 1, explanation: "Wake turbulence can affect following aircraft; applicable spacing depends on aircraft categories and procedures." },
  { subject: "Separation", prompt: "Two aircraft are assigned the same level on intersecting routes. What should the controller do?", options: ["Assume they will miss each other", "Assess the predicted conflict and issue a suitable resolution in time", "Tell both pilots to look outside and decide"], correct_index: 1, explanation: "A controller should identify the potential conflict early and use approved instructions to resolve it." },
  { subject: "Separation", prompt: "What does runway occupancy separation help prevent?", options: ["Aircraft entering or using a runway while it is still occupied", "Incorrect passenger manifests", "Incorrect QNH settings"], correct_index: 0, explanation: "Runway separation protects aircraft from conflicting runway use and occupancy." },
  { subject: "Airspace & Rules", prompt: "What is a CTR?", options: ["Control zone around an aerodrome", "Cruise transition route", "Controller training record"], correct_index: 0, explanation: "A Control Zone is controlled airspace extending from the surface around an aerodrome." },
  { subject: "Airspace & Rules", prompt: "What is the main purpose of a TMA?", options: ["Provide controlled airspace around one or more major aerodromes", "Store aircraft maintenance records", "Mark an aircraft parking stand"], correct_index: 0, explanation: "A Terminal Manoeuvring Area provides controlled airspace for arriving and departing traffic." },
  { subject: "Airspace & Rules", prompt: "What is the difference between altitude and flight level?", options: ["Altitude is referenced to the applicable local pressure datum; flight levels use standard pressure", "They always mean exactly the same thing", "Flight levels are runway distances"], correct_index: 0, explanation: "Altitudes and flight levels use different pressure references; follow the published transition procedures." },
  { subject: "Airspace & Rules", prompt: "When should a controller use a published SID or STAR?", options: ["When applicable and cleared/assigned according to the procedure", "Whenever a pilot asks for any heading", "Only after landing"], correct_index: 0, explanation: "Published procedures structure traffic; controllers must ensure the procedure is applicable and properly assigned." },
  { subject: "Airspace & Rules", prompt: "What is the purpose of a restricted or prohibited area?", options: ["To identify airspace where flight is restricted or not permitted under defined conditions", "To show the shortest taxi route", "To indicate a preferred airline"], correct_index: 0, explanation: "Special-use airspace protects activities or areas through defined access restrictions." },
  { subject: "Clearances & Procedures", prompt: "What should an IFR clearance normally communicate?", options: ["Only the destination airport", "The clearance limit and relevant route, level, departure and transponder instructions", "The aircraft's paint scheme"], correct_index: 1, explanation: "An IFR clearance contains the essential authorisation and instructions for the planned flight." },
  { subject: "Clearances & Procedures", prompt: "What does 'line up and wait' authorise?", options: ["Enter the runway and wait; it is not take-off clearance", "Take off immediately", "Cross every runway on the aerodrome"], correct_index: 0, explanation: "Line up and wait is distinct from take-off clearance." },
  { subject: "Clearances & Procedures", prompt: "A pilot is ready for departure but has not received take-off clearance. What should happen?", options: ["The pilot may depart if the runway looks clear", "The pilot must wait for an explicit take-off clearance", "The pilot should switch off the transponder"], correct_index: 1, explanation: "Readiness or runway appearance does not replace an explicit take-off clearance." },
  { subject: "Clearances & Procedures", prompt: "What is a missed approach?", options: ["A published or instructed procedure followed when an approach cannot be completed to landing", "A taxi route to the terminal", "A type of departure clearance"], correct_index: 0, explanation: "The missed approach provides a defined path and instructions when landing cannot be completed." },
  { subject: "Clearances & Procedures", prompt: "What should a controller do if a pilot requests a route that conflicts with traffic?", options: ["Approve it automatically", "Assess the request and issue an alternative if needed", "Stop communicating"], correct_index: 1, explanation: "Clearances must account for traffic, airspace, coordination and applicable procedures." },
  { subject: "Emergencies", prompt: "An aircraft reports MAYDAY. What is the controller's first priority?", options: ["Prioritise the emergency aircraft and provide assistance/space as appropriate", "Continue routine traffic with no changes", "Ask the pilot to call back later"], correct_index: 0, explanation: "An aircraft in distress receives priority; the controller should assist and coordinate while maintaining awareness of other traffic." },
  { subject: "Emergencies", prompt: "What does transponder code 7600 indicate?", options: ["General emergency", "Radio communication failure", "Unlawful interference"], correct_index: 1, explanation: "7600 indicates radio communication failure." },
  { subject: "Emergencies", prompt: "A pilot reports a PAN-PAN. What does this generally indicate?", options: ["Urgency, but not necessarily grave and imminent danger", "A routine position report", "A confirmed runway clearance"], correct_index: 0, explanation: "PAN-PAN is an urgency call; MAYDAY is used for distress." },
  { subject: "Emergencies", prompt: "A pilot reports an engine problem and requests priority landing. What should the controller do?", options: ["Keep the aircraft in the normal sequence regardless", "Acknowledge, establish intentions, coordinate and facilitate priority as appropriate", "Tell the pilot to select any runway without coordination"], correct_index: 1, explanation: "Clarify the pilot's needs and coordinate a safe priority arrival." },
  { subject: "Emergencies", prompt: "What does squawk 7700 indicate?", options: ["Radio failure", "General emergency", "VFR flight"], correct_index: 1, explanation: "7700 is the general emergency transponder code." },
  { subject: "Weather & Aerodrome", prompt: "In a METAR, what does CAVOK broadly indicate?", options: ["Specified good visibility/weather and no significant cloud under the defined criteria", "Heavy snow at the runway", "A closed control tower"], correct_index: 0, explanation: "CAVOK is used when visibility, weather and cloud meet specified criteria." },
  { subject: "Weather & Aerodrome", prompt: "Why is wind direction important for runway selection?", options: ["Aircraft generally prefer to take off and land into the wind, subject to operational factors", "It determines the callsign", "It changes the runway's published length"], correct_index: 0, explanation: "Wind affects performance; runway selection also considers runway condition, traffic and local procedures." },
  { subject: "Weather & Aerodrome", prompt: "What is wind shear?", options: ["A change in wind speed and/or direction over a short distance", "A runway lighting system", "A type of transponder code"], correct_index: 0, explanation: "Wind shear is a rapid change in wind velocity and can be hazardous, especially near the ground." },
  { subject: "Weather & Aerodrome", prompt: "What is a runway incursion?", options: ["An incorrect presence of an aircraft, vehicle or person on a protected runway area", "A delayed baggage delivery", "A change in cruising level"], correct_index: 0, explanation: "Runway incursions are safety events involving incorrect presence in a runway-protected area." },
  { subject: "Weather & Aerodrome", prompt: "A runway is reported contaminated. What should the controller do?", options: ["Ignore the report", "Pass relevant information and follow local coordination/procedures", "Declare every aircraft unable to land"], correct_index: 1, explanation: "Runway condition information must be communicated and handled using local procedures." },
  { subject: "Traffic Management", prompt: "What is the purpose of sequencing arriving aircraft?", options: ["Arrange a safe and orderly landing sequence", "Make every aircraft use the same callsign", "Increase radio traffic"], correct_index: 0, explanation: "Sequencing organises arrivals while respecting separation and operational constraints." },
  { subject: "Traffic Management", prompt: "A controller is becoming overloaded with radio calls. What is the best approach?", options: ["Speak faster and issue multiple unclear instructions", "Prioritise safety-critical traffic, use concise phraseology and coordinate/seek assistance", "Ignore readbacks"], correct_index: 1, explanation: "Workload management relies on prioritisation, clarity and timely coordination." },
  { subject: "Traffic Management", prompt: "Why are handovers between controller positions important?", options: ["They transfer relevant traffic, clearances, restrictions and coordination information", "They reset aircraft transponders", "They replace pilot readbacks"], correct_index: 0, explanation: "A proper handover preserves situational awareness and continuity of service." },
  { subject: "Traffic Management", prompt: "What should a controller do before transferring an aircraft to another frequency?", options: ["Ensure the receiving unit is appropriate and pass the transfer instruction at a suitable time", "Transfer every aircraft at the same instant", "Delete the flight plan"], correct_index: 0, explanation: "Frequency changes should be coordinated and timed to support safe continuity." },
  { subject: "Traffic Management", prompt: "What is the main purpose of a ground movement plan?", options: ["Keep taxiing traffic organised and prevent conflicts on movement areas", "Choose passenger meals", "Assign cruising flight levels"], correct_index: 0, explanation: "Ground control manages movement-area traffic, routes and runway crossings under local procedures." },
  { subject: "Traffic Management", prompt: "Two pilots request the same departure runway at once. What should the controller consider?", options: ["Readiness, separation, runway status, wake turbulence and traffic sequence", "Which pilot has the newer aircraft", "Which callsign is shorter"], correct_index: 0, explanation: "Departure order must be based on operational conditions and applicable separation." },
  {"subject":"Phraseology","prompt":"When should a controller use 'CORRECTION'?","options":["To identify an error in the previous transmission and give the corrected information","To confirm that an aircraft has changed to another frequency","To advise that a runway inspection has been completed"],"correct_index":0,"explanation":"CORRECTION identifies and amends a transmission error."},
  {"subject":"Separation","prompt":"Why must wake turbulence be considered when sequencing aircraft?","options":["A preceding aircraft can leave hazardous wake for following traffic","Wake turbulence determines the runway's magnetic direction","Wake turbulence sets the aircraft's transponder code"],"correct_index":0,"explanation":"Wake turbulence can affect following aircraft."},
  {"subject":"Airspace & Rules","prompt":"What does an airspace class define?","options":["Applicable operating rules, ATC services and clearance requirements","The aircraft manufacturer's maximum take-off mass","The runway direction and aerodrome elevation"],"correct_index":0,"explanation":"Airspace classification determines applicable rules and services."},
  {"subject":"Clearances & Procedures","prompt":"What should be checked before issuing a runway crossing clearance?","options":["Runway status, conflicting traffic and required coordination","Whether the aircraft has already received take-off clearance","Whether the pilot has selected the destination in the FMS"],"correct_index":0,"explanation":"Runway crossings require careful traffic and runway-status coordination."},
  {"subject":"Emergencies","prompt":"What does transponder code 7500 indicate?","options":["Unlawful interference","Radio communication failure","General emergency"],"correct_index":0,"explanation":"7500 indicates unlawful interference."},
  {"subject":"Weather & Aerodrome","prompt":"What does RVR describe?","options":["Visibility distance along the runway from the pilot's perspective","The height of cloud base above mean sea level","The wind speed measured at the aerodrome"],"correct_index":0,"explanation":"Runway visual range reports visibility along the runway."},
  {"subject":"Traffic Management","prompt":"What is the purpose of a coordinated handoff between ATC units?","options":["Transfer control and relevant traffic information in an agreed manner","Reset aircraft navigation equipment before entering another sector","Allow pilots to select any frequency without instruction"],"correct_index":0,"explanation":"Coordination supports continuity of service and safe transfer of control."},
] as const;

function amsterdamDayBounds(now = new Date()) {
  const getParts = (date: Date) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date).map((part) => [part.type, part.value]));
  const p = getParts(now);
  const nextDate = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day) + 1));
  const toUtc = (parts: Record<string, string>) => Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
  const startNaive = toUtc(p);
  const offsetAt = (instant: number) => {
    const local = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(instant)).map((part) => [part.type, part.value]));
    return Date.UTC(Number(local.year), Number(local.month) - 1, Number(local.day), Number(local.hour), Number(local.minute), Number(local.second)) - instant;
  };
  const start = startNaive - offsetAt(startNaive);
  const nextParts = getParts(nextDate);
  const endNaive = toUtc(nextParts);
  const end = endNaive - offsetAt(endNaive);
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}
const DAILY_ATC_ATTEMPT_LIMIT = 3;
const startSchema = z.object({});
const submitSchema = z.object({
  attemptId: z.string().uuid(),
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    selectedIndex: z.number().int().min(0).max(10),
  })).length(30),
});

export const startAtcExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => startSchema.parse(data ?? {}))
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Check Discord roles on every ATC exam start; the ATC role automatically passes both exams.
    const discordRoles = await syncDiscordExamRoles(context.userId as string);
    if (discordRoles.isAtc) {
      return { exempt: true as const, reason: "Your ATC365 ATC role has been verified." };
    }

    // A current IVAO or VATSIM S1-or-higher controller rating grants an immediate ATC Exam exemption.
    const { data: externalVerifications, error: verificationError } = await supabaseAdmin
      .from("external_network_verifications")
      .select("provider, pilot_exempt, atc_exempt, expires_at")
      .eq("user_id", context.userId as string)
      .in("provider", ["ivao", "vatsim"])
      .gt("expires_at", new Date().toISOString())
      .limit(2);
    if (verificationError) throw new Error("Your external network verification could not be checked. Please try again.");
    const atcVerification = externalVerifications?.find((item) => item.atc_exempt);
    const pilotVerification = externalVerifications?.find((item) => item.pilot_exempt);
    if (atcVerification) {
      const provider = atcVerification.provider === "vatsim" ? "VATSIM" : "IVAO";
      return { exempt: true as const, reason: `Your active ${provider} ATC rating has been verified.` };
    }

    // The ATC exam is only available after the member has passed the Pilot Exam
    // or has a current IVAO or VATSIM PPL-or-higher pilot rating.
    const { data: pilotPass, error: pilotPassError } = await supabaseAdmin
      .from("exam_attempts")
      .select("id")
      .eq("user_id", context.userId as string)
      .eq("exam_type", "pilot")
      .eq("passed", true)
      .not("submitted_at", "is", null)
      .limit(1)
      .maybeSingle();
    if (pilotPassError) throw new Error("Your Pilot Exam result could not be checked. Please try again.");
    if (!pilotPass && !pilotVerification) {
      throw new Error("You must pass the Pilot Exam or verify an IVAO/VATSIM PPL pilot rating before you can take the ATC Exam.");
    }

    const bounds = amsterdamDayBounds();
    const { count: attemptsToday, error: limitError } = await supabaseAdmin.from("exam_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId as string)
      .eq("exam_type", "atc")
      .gte("started_at", bounds.start)
      .lt("started_at", bounds.end);
    if (limitError) throw new Error("Your daily ATC exam limit could not be checked.");
    if ((attemptsToday ?? 0) >= DAILY_ATC_ATTEMPT_LIMIT) {
      throw new Error("You have used all 3 ATC exam attempts for today. You can try again after midnight (Netherlands time).");
    }
    const subjects = [...new Set(ATC_QUESTION_BANK.map((question) => question.subject))];
    const { data: existing, error: existingError } = await supabaseAdmin.from("exam_questions").select("subject, prompt");
    if (existingError) throw new Error("The ATC question bank could not be checked.");
    const existingKeys = new Set((existing ?? []).map((question) => `${question.subject}::${question.prompt}`));
    const missing = ATC_QUESTION_BANK.filter((question) => !existingKeys.has(`${question.subject}::${question.prompt}`));
    if (missing.length) {
      const { error } = await supabaseAdmin.from("exam_questions").insert(missing.map((question) => ({
        subject: question.subject,
        prompt: question.prompt,
        options: [...question.options],
        correct_index: question.correct_index,
        active: true,
      })));
      if (error) throw new Error("The ATC question bank could not be initialized.");
    }

    const { data: pool, error: poolError } = await supabaseAdmin
      .from("exam_questions").select("id, subject, prompt, options").eq("active", true).in("subject", subjects);
    if (poolError) throw new Error("The ATC question bank could not be loaded.");

    const questionCounts: Record<string, number> = {
      "Phraseology": 4,
      "Separation": 4,
      "Airspace & Rules": 4,
      "Clearances & Procedures": 4,
      "Emergencies": 4,
      "Weather & Aerodrome": 5,
      "Traffic Management": 5,
    };
    const selected = shuffled(subjects.flatMap((subject) => {
      const available = (pool ?? []).filter((question) => question.subject === subject);
      const count = questionCounts[subject] ?? 0;
      if (available.length < count) throw new Error(`Not enough active questions for ${subject}.`);
      return shuffled(available).slice(0, count);
    }));

    if (selected.length !== 30) throw new Error("The ATC exam could not prepare 30 questions.");
    const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
    const { data: attempt, error: attemptError } = await supabaseAdmin.from("exam_attempts").insert({
      user_id: context.userId as string,
      exam_type: "atc",
      expires_at: expiresAt,
      question_count: 30,
      pass_mark: 80,
    }).select("id").single();
    if (attemptError || !attempt) throw new Error("Could not start your ATC exam.");

    const { error: rowsError } = await supabaseAdmin.from("exam_attempt_questions").insert(selected.map((question, position) => ({
      attempt_id: attempt.id,
      question_id: question.id,
      position,
    })));
    if (rowsError) {
      await supabaseAdmin.from("exam_attempts").delete().eq("id", attempt.id);
      throw new Error("Could not prepare your ATC exam questions.");
    }

    return {
      attemptId: attempt.id,
      expiresAt,
      attemptsRemainingToday: DAILY_ATC_ATTEMPT_LIMIT - (attemptsToday ?? 0) - 1,
      questions: selected.map((question, index) => ({
        id: question.id,
        subject: question.subject,
        prompt: question.prompt,
        options: optionOrder(question.id, attempt.id, (question.options as string[]).length).map((i) => (question.options as string[])[i]),
        number: index + 1,
      })),
    };
  });

export const submitAtcExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => submitSchema.parse(data))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: attempt, error: attemptError } = await supabaseAdmin.from("exam_attempts")
      .select("id, user_id, expires_at, submitted_at, pass_mark")
      .eq("id", data.attemptId).eq("user_id", context.userId as string).maybeSingle();
    if (attemptError || !attempt) throw new Error("ATC exam attempt not found.");
    if (attempt.submitted_at) throw new Error("This ATC exam has already been submitted.");
    if (new Date(attempt.expires_at).getTime() < Date.now()) throw new Error("Your 20-minute ATC exam time has expired.");

    const { data: attemptQuestions, error: rowsError } = await supabaseAdmin.from("exam_attempt_questions")
      .select("question_id, position").eq("attempt_id", attempt.id).order("position");
    if (rowsError || !attemptQuestions || attemptQuestions.length !== 30) throw new Error("The ATC exam questions could not be verified.");

    const validIds = new Set(attemptQuestions.map((row) => row.question_id));
    const answerIds = new Set(data.answers.map((answer) => answer.questionId));
    if (answerIds.size !== 30 || data.answers.some((answer) => !validIds.has(answer.questionId))) {
      throw new Error("Submit exactly one answer for every ATC exam question.");
    }

    const { data: key, error: keyError } = await supabaseAdmin.from("exam_questions")
      .select("id, subject, prompt, options, correct_index").in("id", [...validIds]);
    if (keyError || !key || key.length !== 30) throw new Error("The ATC answer key could not be checked.");

    const byId = new Map(data.answers.map((answer) => [answer.questionId, answer.selectedIndex]));
    const questionsById = new Map(key.map((question) => [question.id, question]));
    const orderedKey = attemptQuestions.map((row) => questionsById.get(row.question_id)).filter((question): question is NonNullable<typeof question> => Boolean(question));
    if (orderedKey.length !== 30) throw new Error("The ATC answer review could not be ordered.");
    const review = orderedKey.map((question) => {
      const options = question.options as string[];
      const selectedIndex = byId.get(question.id);
      if (!Array.isArray(options) || !Number.isInteger(selectedIndex) || selectedIndex! < 0 || selectedIndex! >= options.length) {
        throw new Error("One or more selected ATC answers are invalid.");
      }
      const bankQuestion = ATC_QUESTION_BANK.find((item) => item.subject === question.subject && item.prompt === question.prompt);
      return {
        questionId: question.id,
        subject: question.subject,
        prompt: question.prompt,
        selectedAnswer: options[optionOrder(question.id, attempt.id, options.length)[selectedIndex!]],
        correctAnswer: options[question.correct_index],
        correct: optionOrder(question.id, attempt.id, options.length)[selectedIndex!] === question.correct_index,
        explanation: bankQuestion?.explanation ?? "Review the relevant ATC training material for this topic.",
      };
    });

    for (const answer of data.answers) {
      const { error } = await supabaseAdmin.from("exam_attempt_questions").update({ selected_index: optionOrder(answer.questionId, attempt.id, ((key.find((q) => q.id === answer.questionId)?.options ?? []) as string[]).length)[answer.selectedIndex] })
        .eq("attempt_id", attempt.id).eq("question_id", answer.questionId);
      if (error) throw new Error("Your ATC answers could not be saved.");
    }

    const correct = review.filter((item) => item.correct).length;
    const score = Math.round((correct / 30) * 100);
    const passed = score >= Number(attempt.pass_mark);
    const { error: updateError } = await supabaseAdmin.from("exam_attempts")
      .update({ score, passed, submitted_at: new Date().toISOString() }).eq("id", attempt.id).eq("user_id", context.userId as string);
    if (updateError) throw new Error("Your ATC exam result could not be saved.");

    let rankRoleAssigned = false;
    if (passed) {
      const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("discord_id, atc_rank")
        .eq("id", context.userId as string)
        .maybeSingle();
      if (profileError) throw new Error("Your ATC rank could not be updated.");
      if (profile?.atc_rank == null) {
        const { error: rankError } = await supabaseAdmin.from("profiles")
          .update({ atc_rank: "S1" })
          .eq("id", context.userId as string)
          .is("atc_rank", null);
        if (rankError) throw new Error("You passed the ATC exam, but your S1 rank could not be saved.");
      }
      if (profile?.atc_rank == null || profile?.atc_rank === "S1") {
        rankRoleAssigned = profile?.discord_id ? await assignS1DiscordRole(profile.discord_id) : false;
      } else {
        // A higher rank already exists; never downgrade it by re-taking the exam.
        rankRoleAssigned = true;
      }
    }

    const bounds = amsterdamDayBounds();
    const { count: attemptsToday, error: countError } = await supabaseAdmin.from("exam_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId as string)
      .eq("exam_type", "atc")
      .gte("started_at", bounds.start)
      .lt("started_at", bounds.end);
    if (countError) throw new Error("Your remaining ATC exam attempts could not be checked.");
    return { correct, total: 30, score, passed, rankRoleAssigned, review, attemptsRemainingToday: Math.max(0, DAILY_ATC_ATTEMPT_LIMIT - (attemptsToday ?? 0)) };
  });
