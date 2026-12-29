import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { syncDiscordExamRoles } from "@/lib/discord-exam-roles";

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

const QUESTION_BANK = [
  { subject: "Air Law", prompt: "What does IFR stand for?", options: ["Instrument Flight Rules","International Flight Route","Internal Flight Regulations"], correct_index: 0, explanation: "IFR means Instrument Flight Rules." },
  { subject: "Air Law", prompt: "What does squawk 7700 indicate?", options: ["General emergency","Radio communication failure","Unlawful interference"], correct_index: 0, explanation: "7700 is the general emergency code." },
  { subject: "Air Law", prompt: "What does a clearance limit identify?", options: ["The point to which an aircraft is cleared","The maximum aircraft range","The end of the runway"], correct_index: 0, explanation: "A clearance limit is the point to which the aircraft is authorised." },
  { subject: "Aircraft General Knowledge", prompt: "Which control surface primarily controls roll?", options: ["Ailerons","Elevator","Rudder"], correct_index: 0, explanation: "Ailerons control roll." },
  { subject: "Aircraft General Knowledge", prompt: "What is the main purpose of flaps on approach?", options: ["Increase lift and drag to support slower speeds","Reduce aircraft mass","Control yaw"], correct_index: 0, explanation: "Flaps alter lift and drag characteristics." },
  { subject: "Aircraft General Knowledge", prompt: "What does the rudder primarily control?", options: ["Yaw","Pitch","Roll"], correct_index: 0, explanation: "The rudder controls yaw about the vertical axis." },
  { subject: "Instrumentation", prompt: "Which instrument indicates rate of climb or descent?", options: ["Vertical speed indicator","Heading indicator","Altimeter setting knob"], correct_index: 0, explanation: "The VSI indicates vertical speed." },
  { subject: "Instrumentation", prompt: "What does QNH allow an altimeter to indicate near an aerodrome?", options: ["Altitude above mean sea level","Height above the runway","Flight level on standard pressure"], correct_index: 0, explanation: "QNH is the altimeter setting for altitude above mean sea level." },
  { subject: "Instrumentation", prompt: "What should a pilot do if heading indications disagree?", options: ["Cross-check instruments and use the appropriate reliable reference","Average all displayed values","Ignore the compass permanently"], correct_index: 0, explanation: "Instrument disagreement requires cross-checking and appropriate procedures." },
  { subject: "Performance", prompt: "What is the likely effect of increased take-off mass, all else equal?", options: ["Longer take-off distance and reduced climb performance","Shorter take-off distance","No performance change"], correct_index: 0, explanation: "Higher mass generally worsens take-off and climb performance." },
  { subject: "Performance", prompt: "Why is density altitude important?", options: ["High density altitude reduces aircraft performance","It sets magnetic variation","It determines runway numbering"], correct_index: 0, explanation: "Lower air density reduces engine, propeller and aerodynamic performance." },
  { subject: "Performance", prompt: "What should landing distance calculations account for?", options: ["Mass, wind, runway condition and other operational factors","Only aircraft colour","Only passenger count"], correct_index: 0, explanation: "Landing distance is affected by multiple aircraft and runway conditions." },
  { subject: "Flight Planning", prompt: "Why is reserve fuel planned?", options: ["To cover specified contingencies and regulatory reserve requirements","To increase payload","To avoid checking weather"], correct_index: 0, explanation: "Fuel planning includes contingency and required reserve fuel." },
  { subject: "Flight Planning", prompt: "If destination weather deteriorates below planning minima, what should be reassessed?", options: ["Destination, alternate, fuel and overall flight feasibility","Only the callsign","Only the cruise heading"], correct_index: 0, explanation: "Weather changes may require revising the operational plan." },
  { subject: "Flight Planning", prompt: "What is an alternate aerodrome?", options: ["A planned suitable aerodrome if landing at destination is not possible or advisable","An airport used only for training","The aircraft's home base"], correct_index: 0, explanation: "An alternate provides another planned landing option." },
  { subject: "Meteorology", prompt: "Which hazards are commonly associated with cumulonimbus clouds?", options: ["Thunderstorms, turbulence and possible icing","Only smooth air","Only light haze"], correct_index: 0, explanation: "CB clouds are associated with convective hazards." },
  { subject: "Meteorology", prompt: "What does TEMPO in a TAF indicate?", options: ["Temporary fluctuations during the stated forecast period","A permanent condition","The temperature at cruise level"], correct_index: 0, explanation: "TEMPO describes temporary changes." },
  { subject: "Meteorology", prompt: "What is wind shear?", options: ["A change in wind speed and/or direction over a short distance","A type of cloud","A runway lighting system"], correct_index: 0, explanation: "Wind shear is a rapid change in wind velocity." },
  { subject: "General Navigation", prompt: "What is the approximate true direction of east?", options: ["090 degrees","180 degrees","270 degrees"], correct_index: 0, explanation: "East is 090 degrees." },
  { subject: "General Navigation", prompt: "Why can heading differ from track?", options: ["Wind drift can cause the aircraft's ground path to differ from its nose direction","Heading measures altitude","They always differ by 90 degrees"], correct_index: 0, explanation: "Heading is direction pointed; track is path over ground." },
  { subject: "General Navigation", prompt: "What is the purpose of a waypoint?", options: ["Define a specific geographic position used for navigation","Identify the aircraft type","Set engine thrust"], correct_index: 0, explanation: "Waypoints define positions along a route." },
  { subject: "Radio Navigation", prompt: "What does a VOR radial represent?", options: ["A magnetic bearing extending from the VOR station","Distance to runway in metres","Aircraft altitude"], correct_index: 0, explanation: "VOR radials are magnetic directions from the station." },
  { subject: "Radio Navigation", prompt: "What does DME provide?", options: ["Slant-range distance from the aircraft to the station","Outside air temperature","Runway visual range"], correct_index: 0, explanation: "DME provides distance information." },
  { subject: "Radio Navigation", prompt: "What guidance does an ILS localizer provide?", options: ["Lateral runway alignment","Vertical glide path only","Distance to destination"], correct_index: 0, explanation: "The localizer provides lateral guidance." },
  { subject: "Principles of Flight", prompt: "What happens when the critical angle of attack is exceeded?", options: ["The wing stalls","The aircraft automatically accelerates","Drag disappears"], correct_index: 0, explanation: "A stall occurs when critical angle of attack is exceeded." },
  { subject: "Principles of Flight", prompt: "In a steady level turn, what generally happens to load factor as bank increases?", options: ["It increases","It becomes zero","It always remains one"], correct_index: 0, explanation: "A steeper level turn requires more lift and increases load factor." },
  { subject: "Principles of Flight", prompt: "What is induced drag associated with?", options: ["Producing lift, especially at higher lift demand","Only landing gear","Radio transmissions"], correct_index: 0, explanation: "Induced drag is linked to lift generation." },
  { subject: "Communications", prompt: "What does 'Wilco' mean?", options: ["I will comply","I have received your transmission only","Unable to communicate"], correct_index: 0, explanation: "Wilco means will comply." },
  { subject: "Communications", prompt: "What should a pilot do if a clearance is unreadable?", options: ["Request repetition or clarification","Guess from context","Proceed without confirmation"], correct_index: 0, explanation: "Safety-critical instructions must be understood." },
  { subject: "Communications", prompt: "What is the purpose of a readback?", options: ["Allow ATC to verify critical instructions were understood correctly","Replace the flight plan","Request a weather report"], correct_index: 0, explanation: "Readbacks help catch misunderstandings." },
  {"subject":"Air Law","prompt":"What is the purpose of a NOTAM?","options":["Distribute time-critical information about operational changes or hazards","Record the aircraft's permanent registration and ownership details","Replace the flight crew's required pre-flight weather assessment"],"correct_index":0,"explanation":"NOTAMs provide operationally relevant information about changes or hazards."},
  {"subject":"Aircraft General Knowledge","prompt":"What can an APU provide when the main engines are shut down?","options":["Electrical power and, on equipped aircraft, pneumatic air","Primary forward thrust for the aircraft during taxi","Independent steering and braking power for the landing gear"],"correct_index":0,"explanation":"An APU commonly supplies electrical and pneumatic power."},
  {"subject":"Instrumentation","prompt":"What does an attitude indicator display?","options":["Pitch and bank relative to the artificial horizon","Distance and bearing to the next navigation waypoint","Engine pressure, temperature and fuel flow information"],"correct_index":0,"explanation":"The attitude indicator displays pitch and bank."},
  {"subject":"Performance","prompt":"How does a headwind generally affect take-off ground roll?","options":["It generally reduces the ground distance required, all else equal","It always increases the required ground distance","It has no effect on take-off performance"],"correct_index":0,"explanation":"A headwind generally reduces ground roll."},
  {"subject":"Flight Planning","prompt":"Why should pilots check NOTAMs before departure?","options":["To identify temporary restrictions, outages and operational changes","To confirm the aircraft's current maintenance release","To replace the need to check destination weather"],"correct_index":0,"explanation":"NOTAMs highlight operational changes relevant to the flight."},
  {"subject":"Meteorology","prompt":"What is a significant hazard associated with freezing precipitation?","options":["Rapid ice accumulation that can degrade aircraft performance","Guaranteed improvement in runway braking action","A permanent reduction in wind speed at all flight levels"],"correct_index":0,"explanation":"Freezing precipitation can cause hazardous ice accumulation."},
  {"subject":"General Navigation","prompt":"What is the difference between track and heading?","options":["Track is the path over the ground; heading is the direction the nose points","Track is altitude; heading is the aircraft's vertical speed","Track is always true north; heading is always magnetic north"],"correct_index":0,"explanation":"Wind can cause track and heading to differ."},
  {"subject":"Radio Navigation","prompt":"What does GNSS provide to an appropriately equipped aircraft?","options":["Satellite-based position and navigation information","A direct voice connection to the nearest control tower","An independent measurement of engine temperature"],"correct_index":0,"explanation":"GNSS provides satellite-based navigation data."},
  {"subject":"Principles of Flight","prompt":"What is the purpose of aircraft trim?","options":["Reduce sustained control forces needed to maintain a flight condition","Increase engine thrust without changing the thrust setting","Automatically prevent every possible stall or overspeed"],"correct_index":0,"explanation":"Trim reduces sustained control pressure."},
  {"subject":"Communications","prompt":"When should a pilot say 'UNABLE'?","options":["When the pilot cannot comply with an instruction or request as issued","When a clearance has been received and understood correctly","When confirming that a frequency change is complete"],"correct_index":0,"explanation":"UNABLE communicates that an instruction cannot be complied with."},
] as const;

async function assignAtplDiscordRole(discordId: string): Promise<boolean> {
  const botToken = process.env["DISCORD_BOT_TOKEN"];
  const guildId = "1490740444466909184";
  const roleId = "1491459844685824051";

  if (!botToken) {
    console.error("[ATC365 exam] Discord role assignment is not configured. Set DISCORD_BOT_TOKEN in the server environment.");
    return false;
  }

  try {
    const response = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordId)}/roles/${encodeURIComponent(roleId)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bot ${botToken}`,
          "Content-Length": "0",
        },
      },
    );

    if (!response.ok) {
      console.error("[ATC365 exam] Discord role assignment failed:", {
        status: response.status,
        response: (await response.text()).slice(0, 500),
      });
      return false;
    }

    return true;
  } catch (error) {
    console.error("[ATC365 exam] Discord role assignment request failed:", error);
    return false;
  }
}

const SUBJECTS = [
  "Air Law",
  "Aircraft General Knowledge",
  "Instrumentation",
  "Performance",
  "Flight Planning",
  "Meteorology",
  "General Navigation",
  "Radio Navigation",
  "Principles of Flight",
  "Communications",
] as const;

const startSchema = z.object({});
const submitSchema = z.object({
  attemptId: z.string().uuid(),
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    selectedIndex: z.number().int().min(0).max(10),
  })).length(30),
});

export const startExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => startSchema.parse(data ?? {}))
  .handler(async ({ context }) => {
    const userId = context.userId as string;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Discord roles are checked server-side on every exam start. Pilot and ATC roles receive the appropriate passes.
    const discordRoles = await syncDiscordExamRoles(userId);
    if (discordRoles.isPilot || discordRoles.isAtc) {
      return { exempt: true as const, reason: discordRoles.isAtc ? "Your ATC365 ATC role has been verified." : "Your ATC365 Pilot role has been verified." };
    }

    // A current IVAO or VATSIM PPL-or-higher pilot rating grants an immediate Pilot Exam exemption.
    const { data: externalVerifications, error: verificationError } = await supabaseAdmin
      .from("external_network_verifications")
      .select("provider, pilot_exempt, expires_at")
      .eq("user_id", userId)
      .in("provider", ["ivao", "vatsim"])
      .eq("pilot_exempt", true)
      .gt("expires_at", new Date().toISOString())
      .limit(2);
    if (verificationError) throw new Error("Your external network verification could not be checked. Please try again.");
    if (externalVerifications?.length) {
      const provider = externalVerifications.some((item) => item.provider === "vatsim") ? "VATSIM" : "IVAO";
      return { exempt: true as const, reason: `Your active ${provider} pilot rating has been verified.` };
    }

    // Seed any missing supplied questions through the server-only admin client.
    const { data: existing, error: existingError } = await supabaseAdmin
      .from("exam_questions")
      .select("subject, prompt");
    if (existingError) {
      console.error("[ATC365 exam] Question bank check failed:", {
        code: existingError.code,
        message: existingError.message,
        details: existingError.details,
        hint: existingError.hint,
      });
      throw new Error("The exam question bank could not be checked. Please contact an administrator.");
    }

    const existingKeys = new Set((existing ?? []).map((q) => `${q.subject}::${q.prompt}`));
    const missingQuestions = QUESTION_BANK.filter(
      (q) => !existingKeys.has(`${q.subject}::${q.prompt}`),
    );
    if (missingQuestions.length) {
      const { error: seedError } = await supabaseAdmin
        .from("exam_questions")
        .insert(missingQuestions.map((q) => ({ ...q, options: [...q.options], active: true })));
      if (seedError) throw new Error("The exam question bank could not be initialized.");
    }

    const { data: pool, error: poolError } = await supabaseAdmin
      .from("exam_questions")
      .select("id, subject, prompt, options")
      .eq("active", true)
      .in("prompt", QUESTION_BANK.map((question) => question.prompt));

    if (poolError) throw new Error("The exam question bank could not be loaded.");
    const questions = shuffled(SUBJECTS.flatMap((subject) => {
      const available = (pool ?? []).filter((q) => q.subject === subject);
      if (available.length < 3) throw new Error(`Not enough active questions are available for ${subject}.`);
      return shuffled(available).slice(0, 3);
    }));

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 20 * 60 * 1000).toISOString();
    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("exam_attempts")
      .insert({
        user_id: userId,
        expires_at: expiresAt,
        exam_type: "pilot",
        question_count: 30,
        pass_mark: 80,
      })
      .select("id")
      .single();

    if (attemptError || !attempt) throw new Error("Could not start your exam.");

    const rows = questions.map((q, position) => ({
      attempt_id: attempt.id,
      question_id: q.id,
      position,
    }));
    const { error: rowsError } = await supabaseAdmin.from("exam_attempt_questions").insert(rows);
    if (rowsError) {
      await supabaseAdmin.from("exam_attempts").delete().eq("id", attempt.id);
      throw new Error("Could not prepare your exam questions.");
    }

    return {
      attemptId: attempt.id,
      expiresAt,
      questions: questions.map((q, index) => ({
        id: q.id,
        subject: q.subject,
        prompt: q.prompt,
        options: optionOrder(q.id, attempt.id, (q.options as string[]).length).map((i) => (q.options as string[])[i]),
        number: index + 1,
      })),
    };
  });

export const submitExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => submitSchema.parse(data))
  .handler(async ({ context, data }) => {
    const userId = context.userId as string;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("exam_attempts")
      .select("id, user_id, expires_at, submitted_at, pass_mark")
      .eq("id", data.attemptId)
      .eq("user_id", userId)
      .maybeSingle();

    if (attemptError || !attempt) throw new Error("Exam attempt not found.");
    if (attempt.submitted_at) throw new Error("This exam has already been submitted.");
    if (new Date(attempt.expires_at).getTime() < Date.now()) throw new Error("Your exam time has expired.");

    const { data: attemptQuestions, error: questionsError } = await supabaseAdmin
      .from("exam_attempt_questions")
      .select("question_id, position")
      .eq("attempt_id", attempt.id)
      .order("position");

    if (questionsError || !attemptQuestions || attemptQuestions.length !== 30) {
      throw new Error("The exam questions could not be verified.");
    }

    const validIds = new Set(attemptQuestions.map((q) => q.question_id));
    const submittedIds = new Set(data.answers.map((answer) => answer.questionId));
    if (submittedIds.size !== 30 || data.answers.some((answer) => !validIds.has(answer.questionId))) {
      throw new Error("Submit exactly one answer for every exam question.");
    }

    const ids = attemptQuestions.map((q) => q.question_id);
    const { data: answerKey, error: keyError } = await supabaseAdmin
      .from("exam_questions")
      .select("id, subject, prompt, correct_index, options")
      .in("id", ids);

    if (keyError || !answerKey || answerKey.length !== 30) {
      throw new Error("The answer key could not be checked.");
    }

    const answersById = new Map(data.answers.map((answer) => [answer.questionId, answer.selectedIndex]));
    let correct = 0;
    for (const question of answerKey) {
      const selected = answersById.get(question.id);
      const options = question.options as string[];
      if (!Array.isArray(options) || !Number.isInteger(selected) || selected! < 0 || selected! >= options.length) {
        throw new Error("One or more selected answers are invalid.");
      }
      if (optionOrder(question.id, attempt.id, options.length)[selected!] === question.correct_index) correct += 1;
    }

    for (const answer of data.answers) {
      const { error } = await supabaseAdmin
        .from("exam_attempt_questions")
        .update({ selected_index: optionOrder(answer.questionId, attempt.id, ((answerKey.find((q) => q.id === answer.questionId)?.options ?? []) as string[]).length)[answer.selectedIndex] })
        .eq("attempt_id", attempt.id)
        .eq("question_id", answer.questionId);
      if (error) throw new Error("Your answers could not be saved.");
    }

    const score = Math.round((correct / 30) * 100);
    const passed = score >= Number(attempt.pass_mark);
    const { error: updateError } = await supabaseAdmin
      .from("exam_attempts")
      .update({ score, passed, submitted_at: new Date().toISOString() })
      .eq("id", attempt.id)
      .eq("user_id", userId);

    if (updateError) throw new Error("Your exam result could not be saved.");

    let roleAssigned = false;
    if (passed) {
      const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles")
        .select("discord_id")
        .eq("id", userId)
        .maybeSingle();

      if (profileError || !profile?.discord_id) {
        console.error("[ATC365 exam] Could not find the member's linked Discord ID:", profileError);
      } else {
        roleAssigned = await assignAtplDiscordRole(profile.discord_id);
      }
    }

    const review = answerKey.map((question) => {
      const options = question.options as string[];
      const selectedIndex = answersById.get(question.id)!;
      const bankItem = QUESTION_BANK.find((item) => item.subject === question.subject && item.prompt === question.prompt);
      return {
        questionId: question.id,
        subject: question.subject,
        prompt: question.prompt,
        selectedAnswer: options[optionOrder(question.id, attempt.id, options.length)[selectedIndex]],
        correctAnswer: options[question.correct_index],
        correct: optionOrder(question.id, attempt.id, options.length)[selectedIndex] === question.correct_index,
        explanation: bankItem?.explanation ?? "Review the relevant pilot training material for this subject.",
      };
    });
    return { correct, total: 30, score, passed, roleAssigned, review };
  });
