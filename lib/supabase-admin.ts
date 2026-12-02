import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabase as publicSupabase } from './supabase';

// Klien server khusus untuk operasi admin, autentikasi, tulis database,
// dan pembacaan data sensitif (kontak_inbox, admin_users, audit_logs, telegram).
// WAJIB set SUPABASE_SERVICE_ROLE_KEY di Vercel Environment Variables (tanpa
// prefix NEXT_PUBLIC_) sebelum menjalankan supabase/rls-hardening.sql.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let warnedFallback = false;

function buildAdminClient(): SupabaseClient {
  if (supabaseUrl && serviceRoleKey && serviceRoleKey.trim().length > 0) {
    return createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  if (!warnedFallback && process.env.NODE_ENV !== 'test') {
    warnedFallback = true;
    console.warn(
      '[SECURITY] SUPABASE_SERVICE_ROLE_KEY belum diset. Menggunakan fallback anon key sementara sampai env diset dan RLS dikunci.'
    );
  }
  return publicSupabase;
}

export const hasServiceRoleKey = Boolean(
  supabaseUrl && serviceRoleKey && serviceRoleKey.trim().length > 0
);

export const supabaseAdmin: SupabaseClient = buildAdminClient();
