import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

type DocumentRow = { id: string; title: string; description: string; storage_path: string; image_storage_path: string | null; file_name: string; created_at: string };
type MemberRow = { id: string; atc_id: string; discord_username: string; verified: boolean };

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Staff administration — ATC365" }] }),
  beforeLoad: async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw redirect({ to: "/login" });
    const { data: allowed } = await (supabase as any).rpc("has_staff_access");
    if (!allowed) throw redirect({ to: "/home" });
  },
  component: AdminPage,
});

function AdminPage() {
  const [role, setRole] = useState("");
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [atcId, setAtcId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);\n  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { data: staff } = await (supabase as any).from("staff_access").select("role").eq("user_id", auth.user.id).maybeSingle();
    setRole(staff?.role ?? "");
    const { data: docs } = await (supabase as any).from("library_documents").select("id,title,description,storage_path,image_storage_path,file_name,created_at").order("created_at", { ascending: false });
    setDocuments((docs ?? []) as DocumentRow[]);
    const { data: people } = await (supabase as any).from("profiles").select("id,atc_id,discord_username,verified").order("atc_id").limit(200);
    setMembers((people ?? []) as MemberRow[]);
  }

  useEffect(() => { void load(); }, []);

  async function addAdmin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role !== "owner") return;
    setBusy(true); setMessage("");
    const { data: member } = await (supabase as any).from("profiles").select("id").eq("atc_id", atcId.trim().toUpperCase()).maybeSingle();
    if (!member) { setMessage("No member found with that ATC365 ID."); setBusy(false); return; }
    const { error } = await (supabase as any).from("staff_access").upsert({ user_id: member.id, role: "admin" });
    setMessage(error ? error.message : "Admin access granted.");
    setAtcId(""); setBusy(false); await load();
  }

  async function verifyMember(member: MemberRow) {
    const { error } = await (supabase as any).from("profiles").update({ verified: !member.verified }).eq("id", member.id);
    setMessage(error ? error.message : (member.verified ? "Verification removed." : "Member verified."));
    await load();
  }

  async function uploadDocument(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !coverImage || !title.trim()) { setMessage("Add a title, cover image and document file."); return; }
    setBusy(true); setMessage("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setBusy(false); return; }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = auth.user.id + "/" + crypto.randomUUID() + "-" + safeName;
    const imagePath = auth.user.id + "/covers/" + crypto.randomUUID() + "-" + coverImage.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const { error: imageError } = await supabase.storage.from("atc365-library").upload(imagePath, coverImage, { contentType: coverImage.type || undefined, upsert: false });
    if (imageError) { setMessage(imageError.message); setBusy(false); return; }
    const { error: uploadError } = await supabase.storage.from("atc365-library").upload(path, file, { contentType: file.type || undefined, upsert: false });
    if (uploadError) { await supabase.storage.from("atc365-library").remove([imagePath]); setMessage(uploadError.message); setBusy(false); return; }
    const { error } = await (supabase as any).from("library_documents").insert({
      title: title.trim(), description: description.trim(), storage_path: path, image_storage_path: imagePath,
      file_name: file.name, content_type: file.type || null, uploaded_by: auth.user.id,
    });
    if (error) {
      await supabase.storage.from("atc365-library").remove([path, imagePath]);
      setMessage(error.message);
    } else {
      setMessage("Document uploaded. It will be available in the upcoming eLibrary.");
      setTitle(""); setDescription(""); setFile(null); setCoverImage(null);
      const input = document.getElementById("library-file") as HTMLInputElement | null;
      if (input) input.value = "";
      await load();
    }
    setBusy(false);
  }

  async function removeDocument(doc: DocumentRow) {
    if (!window.confirm("Delete this document?")) return;
    const paths = [doc.storage_path, doc.image_storage_path].filter(Boolean) as string[];\n    const { error: storageError } = await supabase.storage.from("atc365-library").remove(paths);
    if (storageError) { setMessage(storageError.message); return; }
    const { error } = await (supabase as any).from("library_documents").delete().eq("id", doc.id);
    setMessage(error ? error.message : "Document deleted.");
    await load();
  }

  return (
    <main className="portal-main account-main">
      <div className="account-heading"><div><h1>Staff administration</h1><p>ATC365 internal management</p></div><span className="profile-role-tag">{role.toUpperCase()}</span></div>

      {role === "owner" && <section className="account-card">
        <h2>Admin access</h2>
        <p>Grant admin access using a member's ATC365 ID.</p>
        <form onSubmit={addAdmin} className="admin-inline-form">
          <Input value={atcId} onChange={(e) => setAtcId(e.target.value)} placeholder="ATC123456" required />
          <Button type="submit" disabled={busy}>Add admin</Button>
        </form>
      </section>}

      <section className="account-card">
        <h2>Upload eLibrary document</h2>
        <form onSubmit={uploadDocument} className="admin-form">
          <div className="account-field"><label htmlFor="document-title">Document title</label><Input id="document-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required /></div>
          <div className="account-field"><label htmlFor="document-description">Description</label><Textarea id="document-description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={500} /></div>
          <div className="account-field"><label htmlFor="library-cover">Document image</label><input id="library-cover" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setCoverImage(e.target.files?.[0] ?? null)} required /></div>\n          <div className="account-field"><label htmlFor="library-file">File (max 50 MB)</label><input id="library-file" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required /></div>
          <Button type="submit" disabled={busy || !file || !coverImage}>{busy ? "Uploading…" : "Upload document"}</Button>
        </form>
      </section>

      <section className="account-card">
        <h2>Library documents</h2>
        {documents.length === 0 ? <p>No documents uploaded yet.</p> : <div className="admin-list">{documents.map((doc) => <div className="admin-list-row" key={doc.id}><div><strong>{doc.title}</strong><p>{doc.file_name}</p></div><Button type="button" variant="outline" onClick={() => removeDocument(doc)}>Delete</Button></div>)}</div>}
      </section>

      <section className="account-card">
        <h2>Member verification</h2>
        <p>Verified members will receive a badge on their public profile. The icon can be added later.</p>
        <div className="admin-list">{members.map((member) => <div className="admin-list-row" key={member.id}><div><strong>{member.discord_username}</strong><p>{member.atc_id}</p></div><Button type="button" variant={member.verified ? "outline" : "default"} onClick={() => verifyMember(member)}>{member.verified ? "Remove verified" : "Verify member"}</Button></div>)}</div>
      </section>
      {message && <p role="status" className="account-message">{message}</p>}
    </main>
  );
}
