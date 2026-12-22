import { createFileRoute } from "@tanstack/react-router";

async function signTicket(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)),
  );
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const Route = createFileRoute("/api/play")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const destination = process.env["ROBLOX_PRIVATE_SERVER_URL"];
        const secret = process.env["PLAY_TICKET_SECRET"];
        if (!destination || !secret) {
          return new Response("Play service is not configured.", { status: 503 });
        }

        let target: URL;
        try {
          target = new URL(destination);
        } catch {
          return new Response("Play service is not configured correctly.", { status: 503 });
        }
        if (target.hostname !== "www.roblox.com" || !target.pathname.startsWith("/share")) {
          return new Response("Play destination is not valid.", { status: 503 });
        }

        const ticket = new URL(request.url).searchParams.get("ticket") ?? "";
        const parts = ticket.split(".");
        if (parts.length !== 3) return new Response("Access denied.", { status: 403 });

        const [userId, expiryText, suppliedSignature] = parts;
        const expires = Number(expiryText);
        if (!userId || !/^\d+$/.test(expiryText ?? "") || !Number.isFinite(expires) ||
            expires < Math.floor(Date.now() / 1000) || expires > Math.floor(Date.now() / 1000) + 100) {
          return new Response("Access denied. Please return to ATC365 and try again.", { status: 403 });
        }

        const payload = `${userId}.${expiryText}`;
        const expectedSignature = await signTicket(payload, secret);
        if (!suppliedSignature || suppliedSignature.length !== expectedSignature.length ||
            suppliedSignature !== expectedSignature) {
          return new Response("Access denied.", { status: 403 });
        }

        return new Response(null, {
          status: 302,
          headers: {
            Location: target.toString(),
            "Cache-Control": "no-store, private",
            "Referrer-Policy": "no-referrer",
          },
        });
      },
    },
  },
});
