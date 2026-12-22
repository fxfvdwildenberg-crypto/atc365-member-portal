import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ShieldCheck, UserPlus, BookOpen, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Staff — ATC365" }] }),
  beforeLoad: async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw redirect({ to: "/login" });
    const { data: allowed } = await (supabase as any).rpc("has_staff_access");
    if (!allowed) throw redirect({ to: "/home" });
  },
  component: StaffDashboard,
});

const sections = [
  { title: "Verify members", description: "Review members and manage verification badges.", to: "/admin/verify", icon: ShieldCheck },
  { title: "Add staff", description: "Grant admin access to an existing ATC365 member.", to: "/admin/add", icon: UserPlus },
  { title: "Documents", description: "Upload, view and manage ATC365 documents.", to: "/admin/documents", icon: BookOpen },
];

function StaffDashboard() {
  return <main className="portal-main account-main">
    <div className="account-heading"><div><h1>Staff</h1><p>ATC365 staff workspace</p></div><span className="profile-role-tag">STAFF</span></div>
    <section className="portal-dashboard-grid">
      {sections.map(({ title, description, to, icon: Icon }) => <Link key={to} to={to as any} className="portal-card group">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></div>
        <h2 className="text-lg font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p>
        <div className="mt-5 flex items-center gap-2 text-sm font-medium text-primary">Open page <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></div>
      </Link>)}
    </section>
  </main>;
}
