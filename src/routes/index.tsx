import { createFileRoute } from "@tanstack/react-router";
import { DiscordSignIn } from "@/components/DiscordSignIn";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — ATC365" },
      { name: "description", content: "Sign in to ATC365 using Discord." },
      { property: "og:title", content: "Sign in — ATC365" },
      { property: "og:description", content: "Sign in to ATC365 using Discord." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DiscordSignIn,
});
