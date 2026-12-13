import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function sendGmailSmtpEmail(args: {
  to: string;
  subject: string;
  text: string;
  html: string;
}) {
  const gmailUser = process.env["GMAIL_USER"];
  const appPassword = process.env["GMAIL_APP_PASSWORD"]?.replace(/\s/g, "");

  if (!gmailUser || !appPassword) {
    console.error("[ATC365 email] Missing GMAIL_USER or GMAIL_APP_PASSWORD.");
    return false;
  }

  const tls = await import("node:tls");
  const { createInterface } = await import("node:readline");
  const socket = tls.connect({ host: "smtp.gmail.com", port: 465, servername: "smtp.gmail.com" });
  socket.setTimeout(15000, () => socket.destroy(new Error("Gmail SMTP timed out.")));
  const lines = createInterface({ input: socket });
  const iterator = lines[Symbol.asyncIterator]();

  const readResponse = async () => {
    let response = "";
    while (true) {
      const next = await iterator.next();
      if (next.done) throw new Error("Gmail SMTP connection closed unexpectedly.");
      response += (response ? "\n" : "") + next.value;
      if (next.value.length >= 4 && next.value[3] === " ") return response;
    }
  };
  const command = async (value: string, expected: number[]) => {
    socket.write(value + "\r\n");
    const response = await readResponse();
    const code = Number(response.split("\n").at(-1)?.slice(0, 3));
    if (!expected.includes(code)) throw new Error("Gmail SMTP command failed with response " + code);
    return response;
  };

  try {
    await readResponse(); // 220 greeting
    await command("EHLO atc365.vercel.app", [250]);
    await command("AUTH LOGIN", [334]);
    await command(Buffer.from(gmailUser, "utf8").toString("base64"), [334]);
    await command(Buffer.from(appPassword, "utf8").toString("base64"), [235]);
    await command("MAIL FROM:<" + gmailUser + ">", [250]);
    await command("RCPT TO:<" + args.to + ">", [250, 251]);
    await command("DATA", [354]);

    const boundary = "atc365_" + Date.now().toString(36);
    const encode = (value: string) => Buffer.from(value, "utf8").toString("base64").match(/.{1,76}/g)?.join("\r\n") ?? "";
    const message = [
      "From: ATC365 <" + gmailUser + ">",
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
    ].join("\r\n").replace(/\r?\n\./g, "\r\n..");
    socket.write(message + ".\r\n");
    const sent = await readResponse();
    if (Number(sent.split("\n").at(-1)?.slice(0, 3)) !== 250) throw new Error("Gmail SMTP rejected the message.");
    await command("QUIT", [221]);
    return true;
  } catch (error) {
    console.error("[ATC365 email] Gmail SMTP send failed:", error instanceof Error ? error.message : "unknown error");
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
  const loginUrl = "https://atc365.vercel.app/login";
  const logoUrl = "https://resend-attachments.s3.amazonaws.com/RxQkVgR0WJYT9L56xG7PzB/bb81a34c-1280-4215-b6f8-19fca191096f";
  const footerImageUrl = "https://resend-attachments.s3.amazonaws.com/RxQkVgR0WJYT9L56xG7PzB/baf075e1-cd1d-40f9-89f7-208c13d9cfce";
  const isWelcome = args.purpose === "welcome";
  const subject = isWelcome ? "Welcome to ATC365 — Your Member ID" : "Your ATC365 Member ID";
  const introText = isWelcome
    ? "Thanks for signing up to the ATC365 Network. To log in to your ATC365 account, use your ATC365 ID below."
    : "Here is your requested ATC365 Member ID.";
  const text = (isWelcome
    ? "Thanks for signing up to the ATC365 Network.\nTo log in to your ATC365 account, use your ATC365 ID below.\n\n"
    : "You requested a reminder of your ATC365 Member ID.\n\n") +
    "Hello " + (args.name || "ATC365 member") + ",\n\nYour ATC365 ID is: " + args.atcId +
    "\n\nLog in: " + loginUrl +
    (isWelcome
      ? "\n\nAfter logging in, you can browse the ATC365 Documents to learn how ATC365 works. You can then take the ATC365 exam, which contains 10 questions for each subject. You need at least 80% to pass."
      : "\n\nKeep this ID safe.") +
    "\n\nEnjoy ATC365\n\nYouTube: https://www.youtube.com/@ATC365PTFS\nInstagram: https://www.instagram.com/atc365ptfs/\nDiscord: https://discord.gg/Ahsgnwa5KT\n\nCopyright ATC365, All Rights Reserved";

  const learningSection = isWelcome
    ? '<hr style="width:100%;border:0;border-top:2px solid #eaeaea;margin:22px 0 16px" />' +
      '<p style="margin:0 0 12px">After logging in, you can browse through all of the ATC365 Documents. These documents help you learn how ATC365 works.</p>' +
      '<p style="margin:0 0 12px">After studying the documents, you can take the ATC365 exam. It contains 10 questions for each subject. You will see your result instantly. You need a score of 80% or higher to pass.</p>' +
      '<p style="margin:0 0 16px">Enjoy ATC365</p>'
    : '<p style="margin:18px 0 16px">Enjoy ATC365</p>';

  const html = '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:24px 12px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;font-size:16px;line-height:1.55;color:#172033">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;margin:0 auto"><tr><td>' +
    '<div style="text-align:right;margin-bottom:12px"><img src="' + logoUrl + '" alt="ATC365" width="108" height="108" style="display:inline-block;border:0;border-radius:8px"></div>' +
    '<p style="margin:0 0 12px">Hello ' + safeName + ',</p>' +
    '<p style="margin:0 0 12px">' + introText.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + '</p>' +
    '<p style="margin:0 0 16px">Your ATC365-ID is: <strong style="color:#4e89c4">' + safeId + '</strong></p>' +
    '<p style="margin:0 0 20px"><a href="' + loginUrl + '" style="display:inline-block;padding:10px 14px;background:#246adc;color:#fff;text-decoration:none;border-radius:4px;font-weight:600">Log In</a></p>' +
    learningSection +
    '<hr style="width:100%;border:0;border-top:2px solid #eaeaea;margin:18px 0 16px">' +
    '<img src="' + footerImageUrl + '" alt="Full moon above a mountain and communications tower at dusk" width="600" style="display:block;width:100%;height:auto;border:0;border-radius:8px">' +
    '<p style="margin:12px 0 4px;text-align:center;font-size:10px;color:#666">Copyright ATC365, All Rights Reserved</p>' +
    '<p style="margin:0 0 8px;text-align:center;font-size:12px"><a href="https://www.youtube.com/@ATC365PTFS">YouTube</a> &nbsp; <a href="https://www.instagram.com/atc365ptfs/">Instagram</a> &nbsp; <a href="https://discord.gg/Ahsgnwa5KT">Discord</a></p>' +
    '<p style="margin:0;text-align:center;font-size:10px;color:#666">' +
    (isWelcome ? "If you didn’t create an account, you can ignore this email." : "You received this email because an ATC365 ID reminder was requested for this address.") +
    '</p></td></tr></table></body></html>';

  return sendGmailSmtpEmail({ to: args.to, subject, text, html });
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
