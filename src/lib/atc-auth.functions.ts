import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function sendSendGridEmail(args: {
  to: string;
  subject: string;
  text: string;
  html: string;
}) {
  const apiKey = process.env["SENDGRID_API_KEY"];
  const fromEmail = process.env["SENDGRID_FROM_EMAIL"];

  if (!apiKey || !fromEmail) {
    console.error("[ATC365 email] Missing SENDGRID_API_KEY or SENDGRID_FROM_EMAIL.");
    return false;
  }

  // SendGrid SMTP over implicit TLS (port 465). Credentials remain server-side.
  const tls = await import("node:tls");
  const { createInterface } = await import("node:readline");
  const socket = tls.connect({ host: "smtp.sendgrid.net", port: 465, servername: "smtp.sendgrid.net" });
  socket.setTimeout(15000);
  const lines = createInterface({ input: socket });
  const iterator = lines[Symbol.asyncIterator]();

  const readResponse = async () => {
    let response = "";
    while (true) {
      const next = await iterator.next();
      if (next.done) throw new Error("SendGrid SMTP connection closed unexpectedly.");
      response += (response ? "\\n" : "") + next.value;
      if (next.value.length >= 4 && next.value[3] === " ") return response;
    }
  };
  const command = async (value: string, expected: number[]) => {
    socket.write(value + "\\r\\n");
    const response = await readResponse();
    const code = Number(response.split("\\n").at(-1)?.slice(0, 3));
    if (!expected.includes(code)) throw new Error("SendGrid SMTP command failed with response " + code);
    return response;
  };

  try {
    await readResponse(); // 220 greeting
    await command("EHLO atc365.vercel.app", [250]);
    await command("AUTH LOGIN", [334]);
    await command(Buffer.from("apikey", "utf8").toString("base64"), [334]);
    await command(Buffer.from(apiKey, "utf8").toString("base64"), [235]);
    await command("MAIL FROM:<" + fromEmail + ">", [250]);
    await command("RCPT TO:<" + args.to + ">", [250, 251]);
    await command("DATA", [354]);

    const boundary = "atc365_" + Date.now().toString(36);
    const encode = (value: string) => Buffer.from(value, "utf8").toString("base64").match(/.{1,76}/g)?.join("\\r\\n") ?? "";
    const message = [
      "From: ATC365 <" + fromEmail + ">",
      "To: <" + args.to + ">",
      "Subject: " + args.subject,
      "MIME-Version: 1.0",
      'Content-Type: multipart/alternative; boundary="' + boundary + '"',
      "",
      "--" + boundary,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      encode(args.text),
      "--" + boundary,
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      encode(args.html),
      "--" + boundary + "--",
      "",
    ].join("\\r\\n").replace(/\\r?\\n\\./g, "\\r\\n..");
    socket.write(message + ".\\r\\n");
    const sent = await readResponse();
    if (Number(sent.split("\\n").at(-1)?.slice(0, 3)) !== 250) throw new Error("SendGrid SMTP rejected the message.");
    await command("QUIT", [221]);
    return true;
  } catch (error) {
    console.error("[ATC365 email] SendGrid SMTP send failed:", error instanceof Error ? error.message : "unknown error");
    return false;
  } finally {
    lines.close();
    socket.end();
  }
}

function escapeEmailHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);
}

async function sendAtc365IdEmail(args: {
  to: string;
  name: string;
  atcId: string;
  purpose: "welcome" | "reminder";
}) {
  const safeName = escapeEmailHtml(args.name || "ATC365 member");
  const safeId = escapeEmailHtml(args.atcId);
  const subject = args.purpose === "welcome"
    ? "Your ATC365 Member ID"
    : "Your ATC365 ID reminder";
  const intro = args.purpose === "welcome"
    ? "Welcome to ATC365. Your member account has been created."
    : "You requested a reminder of your ATC365 Member ID.";
  const text = intro + "\n\nHello " + (args.name || "ATC365 member") +
    ",\n\nYour ATC365 ID is: " + args.atcId +
    "\n\nKeep this ID safe.\nATC365";
  const html = '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#172033">' +
    '<h2 style="color:#1456a0">ATC365</h2><p>Hello ' + safeName + ',</p><p>' + intro +
    '</p><div style="padding:18px;background:#f1f5f9;border-radius:10px;text-align:center">' +
    '<div style="font-size:13px;color:#475569">YOUR ATC365 ID</div>' +
    '<div style="font-size:28px;font-weight:bold;letter-spacing:2px;margin-top:8px">' + safeId +
    '</div></div><p>Keep this ID safe.</p><p>ATC365</p></div>';
  return sendSendGridEmail({ to: args.to, subject, text, html });
}

export const signInWithAtcId = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ atcId: z.string().trim().min(1).max(20), password: z.string().min(1).max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createClient } = await import("@supabase/supabase-js");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("email")
      .eq("atc_id", data.atcId.toUpperCase())
      .maybeSingle();
    if (!profile) return { error: "Wrong ATC365 ID or password." as string, session: null };
    const client = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: res, error } = await client.auth.signInWithPassword({
      email: profile.email,
      password: data.password,
    });
    if (error || !res.session) {
      const msg = error?.message.toLowerCase().includes("confirm")
        ? "Please confirm your email first (check your inbox)."
        : "Wrong ATC365 ID or password.";
      return { error: msg, session: null };
    }
    return {
      error: null,
      session: { access_token: res.session.access_token, refresh_token: res.session.refresh_token },
    };
  });

export const requestAtcIdReminder = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().trim().email().max(255) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const normalizedEmail = data.email.toLowerCase();
    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select("email, atc_id, discord_username")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (error) {
      console.error("[ATC365 email] Could not look up the account for an ID reminder:", error);
      return { ok: true };
    }

    // Always return the same response, whether or not an account exists.
    // The destination is taken from the saved profile, never from an arbitrary client value.
    if (profile) {
      await sendAtc365IdEmail({
        to: profile.email,
        name: profile.discord_username,
        atcId: profile.atc_id,
        purpose: "reminder",
      });
    }

    return { ok: true };
  });

export const getNewAccountAtcId = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: p, error } = await supabaseAdmin
      .from("profiles")
      .select("atc_id, email, discord_username")
      .eq("id", data.userId)
      .gte("created_at", since)
      .maybeSingle();

    if (error || !p) {
      if (error) console.error("[ATC365 email] Could not retrieve the new account profile:", error);
      return { atcId: null, emailSent: false };
    }

    const emailSent = await sendAtc365IdEmail({
      to: p.email,
      name: p.discord_username,
      atcId: p.atc_id,
      purpose: "welcome",
    });

    return { atcId: p.atc_id, emailSent };
  });
