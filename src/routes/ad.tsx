import { createFileRoute } from "@tanstack/react-router";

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
              url: "https://atc365.vercel.app/Every%20Flight%2C%20Has%20it's%20own%20voice_20261230_183819_0000.png",
            },
          },
        ],
      },
      {
        type: 10,
        content:
          "    **ATC365**\n\n> Inspired by professional flight simulation networks such as VATSIM and IVAO, ATC365 strives to bring realistic air traffic control to PTFS through authentic phraseology, structured procedures, and a dedicated aviation community.",
      },
      {
        type: 14,
        divider: true,
        spacing: 1,
      },
      {
        type: 10,
        content: "> Ever wanted a more realistic alternative to ATC24?",
      },
      {
        type: 14,
        divider: true,
        spacing: 1,
      },
      {
        type: 10,
        content: "> Then ATC365 might just be the perfect server for you!",
      },
      {
        type: 14,
        divider: true,
        spacing: 1,
      },
      {
        type: 9,
        components: [
          {
            type: 10,
            content: '  **ATC365**\n*“Smooth Operations.”*',
          },
        ],
        accessory: {
          type: 2,
          style: 5,
          label: "Discord",
          url: "https://discord.gg/Ahsgnwa5KT",
        },
      },
      {
        type: 12,
        items: [
          {
            media: {
              url: "https://atc365.vercel.app/Every%20Flight%2C%20Has%20it's%20own%20voice_20261230_183819_0000.png",
            },
          },
        ],
      },
    ],
  },
};

const rotatingAdPreviewImages = [
  "https://atc365.vercel.app/Every%20Flight%2C%20Has%20it's%20own%20voice_20261230_183819_0000.png",
  "https://atc365.vercel.app/Copy%20of%20Copy%20of%20Add%20a%20little%20bit%20of%20body%20text%20(Video)_20261230_172101_0000.gif",
  "https://atc365.vercel.app/Copy%20of%20Add%20a%20little%20bit%20of%20body%20text%20(Video)_20261230_172928_0000.gif",
  "https://atc365.vercel.app/Copy%20of%20Add%20a%20little%20bit%20of%20body%20text%20(Video)_20261230_172241_0000.gif",
  "https://atc365.vercel.app/Add%20a%20little%20bit%20of%20body%20text%20(Video)_20261230_172736_0000.gif",
];

function getRotatingAdPreviewImage() {
  const slot = Math.floor(Date.now() / (20 * 60 * 1000));
  const value = Math.sin(slot * 127.1 + 311.7) * 43758.5453;
  return rotatingAdPreviewImages[Math.floor((value - Math.floor(value)) * rotatingAdPreviewImages.length)];
}

export const Route = createFileRoute("/ad")({
  head: () => ({
    meta: [
      { title: "ATC365 — Smooth Operations" },
      {
        name: "description",
        content:
          "Discover ATC365, a realistic PTFS ATC server inspired by VATSIM, IVAO and real-world aviation procedures.",
      },
      { property: "og:title", content: "ATC365 — Smooth Operations" },
      {
        property: "og:description",
        content:
          "We strive to become the most realistic ATC server in PTFS. Inspired by VATSIM, IVAO and real-world aviation procedures.",
      },
      { property: "og:url", content: "https://atc365.vercel.app/ad" },
      { property: "og:type", content: "website" },
      {
        property: "og:image",
        content: getRotatingAdPreviewImage(),
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "ATC365 — Smooth Operations" },
      {
        name: "twitter:description",
        content:
          "Discover a more realistic ATC experience in PTFS with ATC365.",
      },
      {
        name: "twitter:image",
        content: getRotatingAdPreviewImage(),
      },
    ]
  }),
  component: AdPage,
});

function AdPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-16 text-foreground">
      <div className="w-full max-w-2xl space-y-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-muted-foreground">
          ATC365
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Smooth Operations.
        </h1>
        <p className="mx-auto max-w-xl text-base leading-7 text-muted-foreground">
          We strive to become the most realistic ATC server in PTFS, inspired
          by flight simulation networks and real-world aviation procedures.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <a
            href="https://discord.gg/Ahsgnwa5KT"
            className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Join our Discord
          </a>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input px-5 py-3 text-sm font-semibold transition-colors hover:bg-accent"
          >
            Visit website
          </a>
        </div>
      </div>
    </main>
  );
}
