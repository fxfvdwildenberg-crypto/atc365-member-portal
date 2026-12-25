import { createFileRoute } from "@tanstack/react-router";
import { DiscordSignIn } from "@/components/DiscordSignIn";

const discordComponentEmbed = {
  component: {
    type: 17,
    accent_color: 12223744,
    components: [
      {
        type: 12,
        items: [
          {
            media: {
              url: "https://atc365.vercel.app/1_20261220_154729_0000.png",
            },
          },
        ],
      },
      {
        type: 10,
        content:
          "**ATC365** is a realistic ATC server in PTFS that has studied ICAO to give you the most realistic ATC experience",
      },
      {
        type: 14,
        divider: true,
        spacing: 1,
      },
      {
        type: 12,
        items: [
          {
            media: {
              url: "https://atc365.vercel.app/2_20261220_154729_0001.png",
            },
          },
        ],
      },
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 5,
            label: "Discord",
            url: "https://discord.gg/Ahsgnwa5KT",
          },
          {
            type: 2,
            style: 5,
            label: "Website",
            url: "https://atc365.vercel.app",
          },
        ],
      },
      {
        type: 12,
        items: [
          {
            media: {
              url: "https://api.dweeb.faizo.net/api/avatar/78264faac039a6384262c38a6076dcbc5b36649b75f893a37ae21aeee3fee950.png",
            },
          },
        ],
      },
    ],
  },
};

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
    ],
    scripts: [
      {
        id: "discord:component-embed",
        type: "application/json",
        children: JSON.stringify(discordComponentEmbed),
      },
    ],
  }),
  component: DiscordSignIn,
});
