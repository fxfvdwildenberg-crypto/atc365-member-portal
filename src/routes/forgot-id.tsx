import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/forgot-id")({
  beforeLoad: () => { throw redirect({ to: "/login" }); },
});
