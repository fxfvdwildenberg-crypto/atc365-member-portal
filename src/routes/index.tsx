import { createFileRoute } from "@tanstack/react-router";
import { DiscordSignIn } from "@/components/DiscordSignIn";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ATC365 — Smooth Operations" },
      {
        name: "description",
        content:
          "ATC365 is a realistic ATC server in PTFS, inspired by ICAO procedures.",
      },
      { property: "og:title", content: "ATC365 — Smooth Operations" },
      {
        property: "og:description",
        content:
          "ATC365 is a realistic ATC server in PTFS, inspired by ICAO procedures.",
      },
      { property: "og:url", content: "https://atc365.vercel.app/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ]
  }),
  component: DiscordSignIn,
});
