ALTER TABLE public.library_documents
  ADD COLUMN IF NOT EXISTS image_storage_path text;

COMMENT ON COLUMN public.library_documents.image_storage_path IS
  'Private Storage object path for the document thumbnail/cover image.';
