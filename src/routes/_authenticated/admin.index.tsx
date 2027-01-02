import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "Staff — ATC365" }] }),
  component: StaffDashboard,
});

const sections = [
  { title: "Promotion requests", description: "Review ATC rank applications, watch submissions and award ranks.", to: "/promotions" },
  { title: "Assign ATC ranks", description: "Directly award or change a member’s ATC rank without a promotion application.", to: "/admin/ranks" },
  { title: "Verify members", description: "Review members and manage verification badges.", to: "/admin/verify" },
  { title: "Add staff", description: "Grant admin access to an existing ATC365 member.", to: "/admin/add" },
  { title: "Documents", description: "Upload, view and manage ATC365 documents.", to: "/admin/documents" },
  { title: "Manage charts", description: "Add and remove airport charts in the Charts library.", to: "/admin/charts" },
  { title: "Manage AIP airports", description: "Publish airport locations, frequencies, transition levels, weather and featured airports.", to: "/admin/aip" },
  { title: "Partner applications", description: "Approve or reject virtual airline partnership requests.", to: "/admin/partners" },
];

function StaffDashboard() {
  return <main className="portal-main elibrary-main">
    <section className="elibrary-heading"><h1>Staff</h1><p>Manage ATC365 members, staff access and documents.</p></section>
    <section className="elibrary-grid" aria-label="Staff pages">
      {sections.map(({ title, description, to }) => <a key={to} href={to} className="portal-card elibrary-card block cursor-pointer no-underline">
        <div className="elibrary-card-content">
          <h2>{title}</h2><p>{description}</p>
          <div className="elibrary-card-footer"><span>Staff management</span><span className="elibrary-download">Open page</span></div>
        </div>
      </a>)}
    </section>
  </main>;
}
