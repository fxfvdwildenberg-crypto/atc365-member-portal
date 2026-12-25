import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

const normalDiscordComponentEmbed = {
  "component": {
    "type": 17,
    "accent_color": 12223744,
    "components": [
      {
        "type": 12,
        "items": [
          {
            "media": {
              "url": "https://atc365.vercel.app/Screenshot_2026-09-24_144533.png"
            }
          }
        ]
      },
      {
        "type": 10,
        "content": "**ATC365** is a realistic ATC server in PTFS that has studied ICAO to give you the most realistic ATC experience"
      },
      {
        "type": 12,
        "items": [
          {
            "media": {
              "url": "https://atc365.vercel.app/20261221_103737_0000.png"
            }
          }
        ]
      },
      {
        "type": 1,
        "components": [
          {
            "type": 2,
            "style": 5,
            "label": "Discord",
            "url": "https://discord.gg/Ahsgnwa5KT"
          },
          {
            "type": 2,
            "style": 5,
            "label": "Website",
            "url": "https://atc365.vercel.app"
          }
        ]
      },
      {
        "type": 12,
        "items": [
          {
            "media": {
              "url": "https://atc365.vercel.app/20261220_112117_0000.png"
            }
          }
        ]
      }
    ]
  }
};

const adDiscordComponentEmbed = {
  "component": {
    "type": 17,
    "accent_color": 12223744,
    "components": [
      {
        "type": 12,
        "items": [
          {
            "media": {
              "url": "https://atc365.vercel.app/Screenshot_2026-09-24_144533.png"
            }
          }
        ]
      },
      {
        "type": 10,
        "content": "    **ATC365**\n\n> We strive to become the most realistic ATC server in PTFS. Inspired by flight simulation networks such as VATSIM and IVAO, alongside real-world aviation phraseology and procedures, we aim to deliver an authentic aviation experience."
      },
      {
        "type": 14,
        "divider": true,
        "spacing": 1
      },
      {
        "type": 10,
        "content": "> Ever wanted a more realistic alternative to ATC24?"
      },
      {
        "type": 14,
        "divider": true,
        "spacing": 1
      },
      {
        "type": 10,
        "content": "> Then ATC365 might just be the perfect server for you!"
      },
      {
        "type": 14,
        "divider": true,
        "spacing": 1
      },
      {
        "type": 9,
        "components": [
          {
            "type": 10,
            "content": "  **ATC365**\n*“Smooth Operations.”*"
          }
        ],
        "accessory": {
          "type": 2,
          "style": 5,
          "label": "Discord",
          "url": "https://discord.gg/Ahsgnwa5KT"
        }
      },
      {
        "type": 12,
        "items": [
          {
            "media": {
              "url": "https://atc365.vercel.app/20261220_112117_0000.png"
            }
          }
        ]
      }
    ]
  }
};

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ matches }) => {
    const profileMatch = matches.find((match) => match.routeId === "/u/$atcId");
    const profile = profileMatch?.loaderData as {
      atc_id: string;
      discord_username: string;
      display_name: string | null;
      avatar_url: string | null;
      bio: string | null;
      verified: boolean;
      staff_role: string | null;
      atc_rank: string | null;
    } | null | undefined;
    const profileName = profile?.display_name || profile?.discord_username || "ATC365 Member";
    const profileStatus = profile
      ? [
          profile.atc_rank ? `**ATC Rank:** ${profile.atc_rank}` : null,
          profile.staff_role === "owner" ? "**ATC365 Position:** Owner" : profile.staff_role ? "**ATC365 Position:** Staff" : "**ATC365 Position:** Member",
          `**Verification:** ${profile.verified ? "Verified ✓" : "Not verified"}`,
        ].filter(Boolean).join("\\n")
      : "";
    const profileDiscordComponentEmbed = profile ? {
      component: {
        type: 17,
        accent_color: 12223744,
        components: [{
          type: 9,
          components: [{
            type: 10,
            content: `**${profileName}**\\n@${profile.discord_username} · ${profile.atc_id}\\n\\n**About**\\n${profile.bio?.trim() || "This member hasn't added a bio yet."}\\n\\n${profileStatus}`,
          }],
          accessory: {
            type: 11,
            media: { url: profile.avatar_url || "https://atc365.vercel.app/atc365-logo.svg" },
            description: `${profileName} profile picture`,
          },
        }],
      },
    } : null;
    return ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ATC365" },
      { name: "description", content: "Sign up and log in to ATC365 with your ATC365 ID." },
      { name: "author", content: "ATC365" },
      { property: "og:title", content: "ATC365" },
      { property: "og:description", content: "Sign up and log in to ATC365 with your ATC365 ID." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      
    ],
    scripts: [{
      id: "discord:component-embed",
      type: "application/json",
      children: JSON.stringify(profileDiscordComponentEmbed || (matches.some((match) => match.routeId === "/ad") ? adDiscordComponentEmbed : normalDiscordComponentEmbed)),
    }],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "https://resend-attachments.s3.amazonaws.com/RxQkVgR0WJYT9L56xG7PzB/bb81a34c-1280-4215-b6f8-19fca191096f" },
      { rel: "apple-touch-icon", href: "https://resend-attachments.s3.amazonaws.com/RxQkVgR0WJYT9L56xG7PzB/bb81a34c-1280-4215-b6f8-19fca191096f" },
    ],
    });
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
