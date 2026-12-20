import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type LibraryDocument = {
  id: string;
  title: string;
  description: string | null;
  storage_path: string;
  file_name: string;
  image_storage_path: string | null;
  created_at: string;
  fileUrl?: string;
  imageUrl?: string | null;
};

export const Route = createFileRoute("/_authenticated/elibrary")({
  head: () => ({ meta: [{ title: "eLibrary — ATC365" }] }),
  component: ELibraryPage,
});

function ELibraryPage() {
  const [documents, setDocuments] = useState<LibraryDocument[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadDocuments() {
      setLoading(true);
      setError("");
      const { data, error: queryError } = await (supabase as any)
        .from("library_documents")
        .select("id,title,description,storage_path,file_name,image_storage_path,created_at")
        .order("created_at", { ascending: false });
      if (queryError) {
        if (active) { setError(queryError.message); setLoading(false); }
        return;
      }
      const rows = (data ?? []) as LibraryDocument[];
      const prepared = await Promise.all(rows.map(async (doc) => {
        const [{ data: file }, image] = await Promise.all([
          supabase.storage.from("atc365-library").createSignedUrl(doc.storage_path, 60 * 60),
          doc.image_storage_path
            ? supabase.storage.from("atc365-library").createSignedUrl(doc.image_storage_path, 60 * 60)
            : Promise.resolve({ data: null, error: null }),
        ]);
        return { ...doc, fileUrl: file?.signedUrl, imageUrl: image.data?.signedUrl ?? null };
      }));
      if (active) {
        setDocuments(prepared);
        setLoading(false);
      }
    }
    void loadDocuments();
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return documents;
    return documents.filter((doc) =>
      doc.title.toLocaleLowerCase().includes(term) ||
      (doc.description ?? "").toLocaleLowerCase().includes(term) ||
      doc.file_name.toLocaleLowerCase().includes(term)
    );
  }, [documents, search]);

  return (
    <main className="portal-main elibrary-main">
      <section className="elibrary-heading">
        <h1>eLibrary</h1>
        <p>Browse and download ATC365 documents.</p>
      </section>
      <div className="elibrary-search">
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search documents…"
          aria-label="Search documents"
        />
      </div>
      {loading ? <p className="elibrary-status">Loading documents…</p> :
        error ? <p className="elibrary-status" role="alert">Could not load documents: {error}</p> :
        filtered.length === 0 ? <p className="elibrary-status">{search ? "No documents match your search." : "No documents are available yet."}</p> :
        <section className="elibrary-grid" aria-label="Documents">
          {filtered.map((doc) => (
            <article className="portal-card elibrary-card" key={doc.id}>
              {doc.imageUrl ? <img className="elibrary-cover" src={doc.imageUrl} alt="" /> :
                <div className="elibrary-cover elibrary-cover-placeholder" aria-hidden="true">ATC365</div>}
              <div className="elibrary-card-content">
                <h2>{doc.title}</h2>
                {doc.description && <p>{doc.description}</p>}
                <div className="elibrary-card-footer">
                  <span>{doc.file_name}</span>
                  {doc.fileUrl ? <a className="elibrary-download" href={doc.fileUrl} target="_blank" rel="noreferrer" download={doc.file_name}>Download</a> :
                    <Button disabled>Unavailable</Button>}
                </div>
              </div>
            </article>
          ))}
        </section>}
    </main>
  );
}
