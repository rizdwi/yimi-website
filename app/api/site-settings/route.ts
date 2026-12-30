import { NextResponse } from 'next/server';
import {
  PUBLIC_SITE_SETTINGS_SELECT,
  sanitizePublicSosmed,
  supabase,
} from '@/lib/supabase';
import siteFallback from '@/content/site.json';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const CACHE_HEADERS = {
  'Cache-Control': 'no-cache, no-store, must-revalidate',
  'CDN-Cache-Control': 'no-cache, no-store, must-revalidate',
  'Vercel-CDN-Cache-Control': 'no-cache, no-store, must-revalidate',
};

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select(PUBLIC_SITE_SETTINGS_SELECT)
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        {
          settings: {
            nama_lengkap: siteFallback.namaLengkap,
            singkatan: siteFallback.singkatan,
            tagline: siteFallback.tagline,
            whatsapp: siteFallback.kontak.whatsapp,
            email: siteFallback.kontak.email,
            alamat: siteFallback.kontak.alamat,
            maps_embed: siteFallback.kontak.mapsEmbed,
            jam_operasional: siteFallback.kontak.jamOperasional,
            logo_yayasan: '/logo/logo-yimi.webp',
            foto_yayasan: null,
            sosmed: siteFallback.sosmed,
            bank_1_nama: siteFallback.donasi.bank,
            bank_1_rekening: siteFallback.donasi.noRekening,
            bank_1_an: siteFallback.donasi.atasNama,
            qris_image: siteFallback.donasi.qrisImage,
            qris_string: siteFallback.donasi.qrisString || '',
          },
        },
        { headers: CACHE_HEADERS }
      );
    }

    // Prioritaskan logo_yayasan, fallback ke foto_yayasan atau logo lokal.
    // Hanya kembalikan field publik dari allowlist (tanpa token Telegram / updated_by).
    const rawLogo = data.logo_yayasan || data.foto_yayasan || '/logo/logo-yimi.webp';
    // CMS lama masih menyimpan logo SVG versi lama; arahkan ke logo resmi terbaru.
    const activeLogo = rawLogo === '/logo/logo-yimi.svg' ? '/logo/logo-yimi.webp' : rawLogo;

    return NextResponse.json(
      {
        settings: {
          id: data.id,
          nama_lengkap: data.nama_lengkap,
          singkatan: data.singkatan,
          tagline: data.tagline,
          whatsapp: data.whatsapp,
          email: data.email,
          alamat: data.alamat,
          maps_embed: data.maps_embed,
          jam_operasional: data.jam_operasional,
          bank_1_nama: data.bank_1_nama,
          bank_1_rekening: data.bank_1_rekening,
          bank_1_an: data.bank_1_an,
          qris_image: data.qris_image,
          qris_string: data.qris_string,
          sosmed: sanitizePublicSosmed(data.sosmed),
          logo_yayasan: activeLogo,
          foto_yayasan: activeLogo,
        },
      },
      { headers: CACHE_HEADERS }
    );
  } catch (err) {
    console.error('Error in public site-settings API:', err);
    return NextResponse.json(
      {
        settings: {
          nama_lengkap: siteFallback.namaLengkap,
          singkatan: siteFallback.singkatan,
          tagline: siteFallback.tagline,
          logo_yayasan: '/logo/logo-yimi.webp',
        },
      },
      { headers: CACHE_HEADERS }
    );
  }
}
