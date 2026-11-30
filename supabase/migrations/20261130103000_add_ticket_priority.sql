-- Migrasi penambahan kolom priority pada tabel tickets
ALTER TABLE public.tickets
ADD COLUMN IF NOT EXISTS priority TEXT DEFAULT 'medium';

-- Menambahkan check constraint jika belum ada
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tickets_priority_check'
  ) THEN
    ALTER TABLE public.tickets
    ADD CONSTRAINT tickets_priority_check
    CHECK (priority IN ('low', 'medium', 'high', 'urgent'));
  END IF;
END $$;
