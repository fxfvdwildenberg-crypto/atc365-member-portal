-- Grant table-level privileges; RLS policies still control which rows users can access.
GRANT SELECT, INSERT, DELETE ON TABLE public.library_documents TO authenticated;

NOTIFY pgrst, 'reload schema';
