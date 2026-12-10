import { createClient } from '@supabase/supabase-js';

// TIDAK ADA fallback hardcoded. Anon key memang public-by-design (dibawa ke
// browser via NEXT_PUBLIC_), tapi menanamnya di kode membuat rotasi key
// mustahil tanpa deploy ulang. Ambil selalu dari environment.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY belum diset. ' +
      'Set di .env.local (dev) atau Vercel Environment Variables (production).'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Daftar kolom publik aman dari site_settings (menghindari kebocoran
// telegram_bot_token, telegram_chat_id, dan updated_by ke HTML/JSON publik).
export const PUBLIC_SITE_SETTINGS_SELECT =
  'id,nama_lengkap,singkatan,tagline,whatsapp,email,alamat,maps_embed,jam_operasional,foto_yayasan,logo_yayasan,bank_1_nama,bank_1_rekening,bank_1_an,qris_image,qris_string,sosmed';

export function sanitizePublicSosmed(raw: unknown): {
  youtube?: string;
  instagram?: string;
  telegram?: string;
  facebook?: string;
} {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const pick = (key: string) => (typeof obj[key] === 'string' ? obj[key] : undefined);
  return {
    ...(pick('youtube') ? { youtube: pick('youtube') } : {}),
    ...(pick('instagram') ? { instagram: pick('instagram') } : {}),
    ...(pick('telegram') ? { telegram: pick('telegram') } : {}),
    ...(pick('facebook') ? { facebook: pick('facebook') } : {}),
  };
}
