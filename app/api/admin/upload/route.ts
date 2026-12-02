import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/auth';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';
import { createAuditLog } from '@/lib/audit';
import { detectImageFromMagicBytes } from '@/lib/security';

const DOC_MIME_MAP: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/plain': 'txt',
};

function hasValidDocMagic(buf: Uint8Array, mime: string): boolean {
  if (mime === 'application/pdf') {
    return (
      buf.length >= 5 &&
      buf[0] === 0x25 &&
      buf[1] === 0x50 &&
      buf[2] === 0x44 &&
      buf[3] === 0x46 &&
      buf[4] === 0x2d
    );
  }
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  }
  if (mime === 'application/msword' || mime === 'application/vnd.ms-excel') {
    return buf.length >= 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
  }
  if (mime === 'text/plain') {
    return !buf.includes(0x00);
  }
  return false;
}

export async function POST(req: NextRequest) {
  const session = await getAdminSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const formData = await req.formData();
    let files = formData.getAll('files') as File[];
    if (!files || files.length === 0) {
      files = formData.getAll('file') as File[];
    }

    if (!files || files.length === 0 || !files[0]?.name) {
      return NextResponse.json({ error: 'Tidak ada berkas yang diunggah.' }, { status: 400 });
    }

    if (files.length > 20) {
      return NextResponse.json(
        { error: 'Maksimal 20 berkas dalam satu kali unggahan.' },
        { status: 400 }
      );
    }

    const results: Array<{
      url: string;
      fileName: string;
      size: number;
      originalName: string;
      isImage: boolean;
    }> = [];

    for (const file of files) {
      if (!file || typeof file.arrayBuffer !== 'function') continue;

      if (file.size === 0 || file.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: `Ukuran berkas ${file.name} tidak valid. Maksimal 10 MB per berkas.` },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      // Verifikasi konten biner asli; SVG ditolak untuk mencegah stored XSS.
      const detectedImg = detectImageFromMagicBytes(buffer);
      const docExt = DOC_MIME_MAP[file.type];
      const isValidDoc = Boolean(docExt && hasValidDocMagic(buffer, file.type));

      if (!detectedImg && !isValidDoc) {
        return NextResponse.json(
          {
            error: `Format berkas ${file.name} tidak didukung atau isi berkas tidak sesuai. Unggah gambar raster (JPG, PNG, WebP, GIF) atau dokumen (PDF, Word, Excel, TXT).`,
          },
          { status: 400 }
        );
      }

      const isImage = Boolean(detectedImg);
      const safeExt = detectedImg ? detectedImg.ext : docExt;
      const safeMime = detectedImg ? detectedImg.mime : file.type;
      const cleanBase = file.name
        .replace(/\.[^/.]+$/, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 60) || 'berkas';
      const randomSuffix = crypto.randomBytes(6).toString('hex');
      const fileName = `${Date.now()}_${randomSuffix}-${cleanBase}.${safeExt}`;

      const { error: uploadError } = await supabase.storage
        .from('yimi-media')
        .upload(fileName, buffer, {
          contentType: safeMime,
          upsert: false,
        });

      if (uploadError) {
        console.error('Supabase storage upload error:', uploadError);
        return NextResponse.json(
          { error: `Gagal mengunggah berkas ${file.name}: ${uploadError.message}` },
          { status: 500 }
        );
      }

      const { data: publicData } = supabase.storage
        .from('yimi-media')
        .getPublicUrl(fileName);

      results.push({
        url: publicData.publicUrl,
        fileName,
        size: file.size,
        originalName: file.name,
        isImage,
      });
    }

    if (results.length === 0) {
      return NextResponse.json({ error: 'Gagal memproses berkas yang diunggah.' }, { status: 400 });
    }

    await createAuditLog(
      session.email,
      'Media',
      `Mengunggah ${results.length} berkas: ${results.map((r) => r.fileName).slice(0, 3).join(', ')}${results.length > 3 ? '...' : ''}`,
      undefined,
      { count: results.length, urls: results.map((r) => r.url) }
    );

    const first = results[0];
    return NextResponse.json({
      success: true,
      url: first.url,
      fileName: first.fileName,
      originalName: first.originalName,
      size: first.size,
      isImage: first.isImage,
      urls: results.map((r) => r.url),
      results,
      count: results.length,
    });
  } catch (err: unknown) {
    console.error('API Upload error:', err);
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan server saat memproses unggahan.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
