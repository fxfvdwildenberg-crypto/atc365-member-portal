import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "ATC365" },
      { name: "description", content: "ATC365 home." },
      { property: "og:title", content: "ATC365" },
      { property: "og:description", content: "ATC365 home." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <main className="grid min-h-screen place-items-center bg-black">
      <p className="text-5xl font-semibold text-white">hi</p>
    </main>
  ),
});
