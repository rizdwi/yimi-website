import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';
import { isValidKuitansiRef, publicCacheHeaders } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const refParam = (searchParams.get('ref') || '').trim().toUpperCase();

  if (!refParam) {
    return NextResponse.json(
      { error: 'Parameter ref wajib diisi' },
      { status: 400 }
    );
  }

  // Tolak karakter wildcard (% / _) atau format tidak sah agar tidak bisa enumerasi data donatur
  if (!isValidKuitansiRef(refParam)) {
    return NextResponse.json(
      { found: false, message: 'Format nomor registrasi tidak valid. Gunakan format YIMI-...' },
      { status: 400 }
    );
  }

  try {
    // Cari pesan di kontak_inbox yang memuat ref_id exact
    const { data, error } = await supabase
      .from('kontak_inbox')
      .select('id, nama, kategori, pesan, created_at, status')
      .like('pesan', `%"ref_id":"${refParam}"%`)
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Error lookup kuitansi by ref:', error);
      return NextResponse.json(
        { error: 'Terjadi kesalahan sistem' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { found: false, message: 'Nomor registrasi tidak ditemukan' },
        { status: 404 }
      );
    }

    let parsed: Record<string, unknown> = {};
    try {
      if (data.pesan && data.pesan.startsWith('{')) {
        parsed = JSON.parse(data.pesan) as Record<string, unknown>;
      }
    } catch {
      // fallback
    }

    const str = (key: string) =>
      typeof parsed[key] === 'string' ? (parsed[key] as string) : '';

    // Verifikasi kecocokan exact setelah parse JSON (defense-in-depth)
    const storedRef = str('ref_id').toUpperCase();
    if (storedRef !== refParam) {
      return NextResponse.json(
        { found: false, message: 'Nomor registrasi tidak ditemukan' },
        { status: 404 }
      );
    }
    const isAnon = Boolean(parsed.is_anonim);
    const namaTampil = isAnon
      ? 'Hamba Allah'
      : (str('nama_asli') || data.nama || 'Muhsinin YIMI').replace(/\s*\(Anonim.*?\)/i, '');

    return NextResponse.json(
      {
        found: true,
        receipt: {
          ref_id: str('ref_id') || refParam,
          nama: namaTampil,
          program: str('program') || data.kategori.replace('Konfirmasi Donasi: ', '') || 'Pembebasan Lahan Wakaf YIMI',
          nominal: Number(parsed.nominal) || 0,
          tanggal: str('tanggal_transfer') || (data.created_at ? data.created_at.split('T')[0] : ''),
          bank: str('bank_tujuan') || 'Bank Syariah Indonesia (BSI)',
          status: data.status === 'terverifikasi' ? 'terverifikasi' : 'menunggu',
        },
      },
      { headers: publicCacheHeaders(30) }
    );
  } catch (err) {
    console.error('Exception lookup kuitansi:', err);
    return NextResponse.json(
      { error: 'Gagal memproses pencarian kuitansi' },
      { status: 500 }
    );
  }
}
