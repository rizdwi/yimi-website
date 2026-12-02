import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';
import { detectImageFromMagicBytes } from '@/lib/security';

const ALLOWED_PROOF_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json(
        { error: 'Berkas bukti transfer wajib disertakan.' },
        { status: 400 }
      );
    }

    // Maksimal 5 MB
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Ukuran foto tidak valid. Maksimal 5 MB.' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Validasi isi biner asli (magic bytes), tidak hanya header Content-Type dari klien
    const detected = detectImageFromMagicBytes(buffer);
    if (!detected || !ALLOWED_PROOF_MIMES.has(detected.mime)) {
      return NextResponse.json(
        { error: 'Format berkas tidak valid. Harap unggah foto asli (JPG, PNG, atau WebP).' },
        { status: 400 }
      );
    }

    // Nama berkas acak 96-bit agar URL bukti transfer tidak mudah ditebak
    const randomToken = crypto.randomBytes(12).toString('hex');
    const fileName = `bukti-donasi/${Date.now()}_${randomToken}.${detected.ext}`;

    const { error: uploadError } = await supabase.storage
      .from('yimi-media')
      .upload(fileName, buffer, {
        contentType: detected.mime,
        upsert: false,
      });

    if (uploadError) {
      console.error('Gagal upload bukti donasi ke Supabase Storage:', uploadError);
      return NextResponse.json(
        { error: 'Gagal mengunggah foto bukti transfer. Silakan periksa koneksi internet Anda.' },
        { status: 500 }
      );
    }

    const { data: publicData } = supabase.storage
      .from('yimi-media')
      .getPublicUrl(fileName);

    return NextResponse.json({
      success: true,
      url: publicData.publicUrl,
      fileName,
    });
  } catch (error) {
    console.error('Error upload bukti transfer:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan sistem saat memproses unggahan.' },
      { status: 500 }
    );
  }
}
