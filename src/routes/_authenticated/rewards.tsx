import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/rewards")({
  beforeLoad: () => {
    throw redirect({ to: "/badges", replace: true });
  },
});
