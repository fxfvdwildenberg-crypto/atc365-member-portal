import { createFileRoute } from "@tanstack/react-router";
import { DiscordSignIn } from "@/components/DiscordSignIn";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — ATC365" },
      { name: "description", content: "Log in to ATC365 using Discord." },
      { property: "og:title", content: "Log in — ATC365" },
      { property: "og:description", content: "Log in to ATC365 using Discord." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DiscordSignIn,
});
