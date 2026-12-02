-- ============================================================
-- Hardening Row Level Security (RLS) Supabase untuk YIMI
-- Target Project: fopqfjqztvmktzvahjrh (yimi-website)
-- ============================================================
-- PENTING — URUTAN EKSEKUSI (JANGAN TERBALIK):
-- 1. Set environment variable SUPABASE_SERVICE_ROLE_KEY di Vercel
--    project yimiweb/yimi-website (Production & Preview, TANPA prefix
--    NEXT_PUBLIC_) dan redeploy.
-- 2. Pastikan login /admin, baca berita, dan konfirmasi donasi berjalan
--    normal memakai build terbaru (yang sudah memakai lib/supabase-admin.ts).
-- 3. Baru jalankan seluruh skrip SQL ini (via Supabase MCP apply_migration
--    atau Supabase Dashboard -> SQL Editor).
--
-- Prinsip:
-- - Seluruh operasi tulis (INSERT/UPDATE/DELETE) dan pembacaan tabel sensitif
--   dilakukan lewat API server Next.js menggunakan service_role (bypass RLS).
-- - Peran publik `anon` HANYA diizinkan SELECT pada tabel konten publik yang
--   memang aman tampil di browser, dengan pembatasan kolom pada `site_settings`
--   agar `telegram_bot_token`, `telegram_chat_id`, dan `updated_by` tidak
--   pernah bisa dibaca langsung melalui PostgREST.
-- ============================================================

-- 1. Tabel sensitif: kunci penuh dari anon & authenticated
DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'admin_users',
    'audit_logs',
    'kontak_inbox',
    'donasi_konfirmasi',
    'visitor_logs',
    'seo_rankings'
  ]
  LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      FOR pol IN
        SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
      END LOOP;
    END IF;
  END LOOP;
END $$;

-- 2. Tabel konten publik: hanya SELECT untuk anon (tidak ada INSERT/UPDATE/DELETE)
DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'site_settings',
    'programs',
    'jadwal_kajian',
    'wakaf_lahan',
    'land_updates',
    'news_posts',
    'gallery_items',
    'static_pages'
  ]
  LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      FOR pol IN
        SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
      END LOOP;
    END IF;
  END LOOP;
END $$;

-- 3. Kebijakan SELECT publik yang ketat + pembatasan kolom site_settings
DO $$
BEGIN
  IF to_regclass('public.site_settings') IS NOT NULL THEN
    -- Cabut hak SELECT tabel penuh dari anon/authenticated, lalu beri SELECT
    -- hanya pada 16 kolom publik aman (blokir telegram_bot_token, telegram_chat_id, updated_by).
    REVOKE ALL ON TABLE public.site_settings FROM anon, authenticated;
    GRANT SELECT (
      id,
      nama_lengkap,
      singkatan,
      tagline,
      whatsapp,
      email,
      alamat,
      maps_embed,
      jam_operasional,
      foto_yayasan,
      logo_yayasan,
      bank_1_nama,
      bank_1_rekening,
      bank_1_an,
      qris_image,
      sosmed
    ) ON public.site_settings TO anon;

    CREATE POLICY "anon_read_site_settings"
      ON public.site_settings FOR SELECT TO anon USING (true);
  END IF;

  IF to_regclass('public.programs') IS NOT NULL THEN
    CREATE POLICY "anon_read_programs"
      ON public.programs FOR SELECT TO anon USING (COALESCE(is_archived, false) = false);
  END IF;

  IF to_regclass('public.jadwal_kajian') IS NOT NULL THEN
    CREATE POLICY "anon_read_jadwal_kajian"
      ON public.jadwal_kajian FOR SELECT TO anon USING (COALESCE(is_active, true) = true);
  END IF;

  IF to_regclass('public.wakaf_lahan') IS NOT NULL THEN
    CREATE POLICY "anon_read_wakaf_lahan"
      ON public.wakaf_lahan FOR SELECT TO anon USING (true);
  END IF;

  IF to_regclass('public.land_updates') IS NOT NULL THEN
    CREATE POLICY "anon_read_land_updates"
      ON public.land_updates FOR SELECT TO anon USING (true);
  END IF;

  IF to_regclass('public.news_posts') IS NOT NULL THEN
    CREATE POLICY "anon_read_published_news"
      ON public.news_posts FOR SELECT TO anon USING (status = 'terbit');
  END IF;

  IF to_regclass('public.gallery_items') IS NOT NULL THEN
    CREATE POLICY "anon_read_safe_gallery"
      ON public.gallery_items FOR SELECT TO anon
      USING (
        COALESCE(tampil_publik, false) = true
        AND NOT (
          COALESCE(kategori, '') ILIKE '%TK%'
          AND COALESCE(izin_orang_tua, false) = false
        )
      );
  END IF;

  IF to_regclass('public.static_pages') IS NOT NULL THEN
    CREATE POLICY "anon_read_published_static_pages"
      ON public.static_pages FOR SELECT TO anon USING (status = 'terbit');
  END IF;
END $$;

-- 4. Storage bucket yimi-media: cabut seluruh policy tulis/hapus/ubah untuk anon
--    dan hanya sisakan SELECT read-only untuk objek di bucket yimi-media.
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Allow public uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow anon uploads" ON storage.objects;
DROP POLICY IF EXISTS "Public Delete Access on yimi-media" ON storage.objects;
DROP POLICY IF EXISTS "Public Insert Access on yimi-media" ON storage.objects;
DROP POLICY IF EXISTS "Public Read Access on yimi-media" ON storage.objects;
DROP POLICY IF EXISTS "Public Update Access on yimi-media" ON storage.objects;
DROP POLICY IF EXISTS "anon_read_yimi_media_public" ON storage.objects;

CREATE POLICY "anon_read_yimi_media_public"
  ON storage.objects FOR SELECT TO anon
  USING (bucket_id = 'yimi-media');
