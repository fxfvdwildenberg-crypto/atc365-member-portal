import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";

type Bulletin = { id: string; kind: "announcement" | "event" | "banner"; title: string; body: string; starts_at: string | null; ends_at: string | null; active: boolean; created_at: string };

export const Route = createFileRoute("/_authenticated/admin/communications")({
  head: () => ({ meta: [{ title: "Dashboard communications — ATC365 Staff" }] }),
  component: CommunicationsAdmin,
});

function CommunicationsAdmin() {
  const [items, setItems] = useState<Bulletin[]>([]);
  const [kind, setKind] = useState<Bulletin["kind"]>("announcement");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [active, setActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    const { data, error } = await (supabase as any).from("portal_bulletins").select("*").order("created_at", { ascending: false });
    if (error) setNotice(error.message); else setItems((data ?? []) as Bulletin[]);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !body.trim()) { setNotice("Enter a title and message."); return; }
    setSaving(true); setNotice("");
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from("portal_bulletins").insert({
      kind, title: title.trim(), body: body.trim(),
      starts_at: startsAt ? new Date(startsAt).toISOString() : null,
      ends_at: endsAt ? new Date(endsAt).toISOString() : null,
      active, created_by: auth.user?.id ?? null,
    });
    if (error) setNotice(error.message);
    else { setTitle(""); setBody(""); setStartsAt(""); setEndsAt(""); setActive(true); setNotice("Published successfully."); await load(); }
    setSaving(false);
  }
  async function toggle(item: Bulletin) {
    const { error } = await supabase.from("portal_bulletins").update({ active: !item.active }).eq("id", item.id);
    if (error) setNotice(error.message); else await load();
  }
  async function remove(item: Bulletin) {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    const { error } = await supabase.from("portal_bulletins").delete().eq("id", item.id);
    if (error) setNotice(error.message); else await load();
  }

  return <main className="portal-main atc365-subpage atc365-communications-admin">
    <section className="atc365-subpage-heading"><div><p className="portal-eyebrow">STAFF TOOLS</p><h1>Dashboard communications</h1><p>Publish announcements, events and a message banner for members.</p></div></section>
    <section className="atc365-communications-form">
      <h2>Create dashboard message</h2>
      <form onSubmit={publish}>
        <label>Message type<select value={kind} onChange={(e) => setKind(e.target.value as Bulletin["kind"])}><option value="announcement">Announcement</option><option value="event">Event</option><option value="banner">Top message</option></select></label>
        <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required placeholder="Message title"/></label>
        <label>Message<textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={3000} required placeholder="Write the message members will see."/></label>
        {kind === "event" && <div className="atc365-communications-dates"><label>Event starts<input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)}/></label><label>Event ends (optional)<input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)}/></label></div>}
        <label className="atc365-communications-checkbox"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)}/> Publish immediately</label>
        <button type="submit" disabled={saving}>{saving ? "Publishing…" : "Publish to dashboard"}</button>
      </form>
      {notice && <p className="atc365-communications-notice" role="status">{notice}</p>}
    </section>
    <section className="atc365-communications-list">
      <h2>Published and scheduled messages</h2>
      {loading ? <p>Loading messages…</p> : items.length === 0 ? <p>No dashboard messages have been created yet.</p> : items.map((item) => <article key={item.id}>
        <div><span className={`atc365-communications-kind kind-${item.kind}`}>{item.kind === "banner" ? "TOP MESSAGE" : item.kind.toUpperCase()}</span><h3>{item.title}</h3><p>{item.body}</p>{item.starts_at && <small>Starts: {new Date(item.starts_at).toLocaleString()}</small>}</div>
        <div className="atc365-communications-actions"><span>{item.active ? "Published" : "Hidden"}</span><button type="button" onClick={() => void toggle(item)}>{item.active ? "Hide" : "Publish"}</button><button type="button" className="danger" onClick={() => void remove(item)}>Delete</button></div>
      </article>)}
    </section>
  </main>;
}
