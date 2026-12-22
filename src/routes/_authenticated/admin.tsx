import { createFileRoute, Link, redirect } from "@tanstack/react-router";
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
  { title: "Verify members", description: "Review members and manage verification badges.", to: "/admin/verify" },
  { title: "Add staff", description: "Grant admin access to an existing ATC365 member.", to: "/admin/add" },
  { title: "Documents", description: "Upload, view and manage ATC365 documents.", to: "/admin/documents" },
];

function StaffDashboard() {
  return <main className="portal-main elibrary-main">
    <section className="elibrary-heading"><h1>Staff</h1><p>Manage ATC365 members, staff access and documents.</p></section>
    <section className="elibrary-grid" aria-label="Staff pages">
      {sections.map(({ title, description, to }) => <Link key={to} to={to as any} className="portal-card elibrary-card">
        <div className="elibrary-card-content">
          <h2>{title}</h2><p>{description}</p>
          <div className="elibrary-card-footer"><span>Staff management</span><span className="elibrary-download">Open page</span></div>
        </div>
      </Link>)}
    </section>
  </main>;
}
