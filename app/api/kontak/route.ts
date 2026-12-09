import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';
import { sendTelegramNotification } from '@/lib/telegram';
import { escapeTelegramHtml, getClientIp } from '@/lib/security';
import { verifyTurnstileToken } from '@/lib/turnstile';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    // Anti-Spam Honeypot check
    if (body.website_trap || body._hp) {
      // Bot detected silently
      return NextResponse.json({ success: true, message: 'Pesan Anda telah diterima.' });
    }

    const clientIp = getClientIp(req);
    const turnstileCheck = await verifyTurnstileToken({
      token: body.turnstileToken ?? body['cf-turnstile-response'],
      expectedAction: 'contact',
      remoteip: clientIp,
    });
    if (!turnstileCheck.ok) {
      return NextResponse.json(
        { error: 'Verifikasi keamanan gagal atau kedaluwarsa. Silakan ulangi dan kirim kembali.' },
        { status: 403 }
      );
    }

    const nama = String(body.nama || '').trim().slice(0, 120);
    const kontak = String(body.kontak || '').trim().slice(0, 120);
    const kategori = String(body.kategori || 'Umum').trim().slice(0, 80);
    const pesan = String(body.pesan || '').trim().slice(0, 2000);

    if (!nama || !kontak || !pesan) {
      return NextResponse.json(
        { error: 'Nama, kontak (WhatsApp/Email), dan pesan wajib diisi.' },
        { status: 400 }
      );
    }

    const todayUtc = new Date().toISOString().split('T')[0];
    const ipHash = crypto
      .createHash('sha256')
      .update(`${clientIp}:${todayUtc}:yimi-kontak`)
      .digest('hex')
      .slice(0, 16);

    const { error } = await supabase.from('kontak_inbox').insert({
      nama,
      kontak,
      kategori,
      pesan,
      status: 'baru',
      dibaca: false,
      ip_address: ipHash,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error('Failed to save contact message to Supabase:', error);
      return NextResponse.json({ error: 'Gagal mengirim pesan. Silakan coba lagi.' }, { status: 500 });
    }

    // Notifikasi instan ke Telegram pengurus (non-blocking)
    const tgMsg = `📬 <b>Pesan Silaturahim Baru Masuk!</b>\n\n` +
      `<b>Nama:</b> ${escapeTelegramHtml(nama)}\n` +
      `<b>Kontak:</b> ${escapeTelegramHtml(kontak)}\n` +
      `<b>Kategori:</b> ${escapeTelegramHtml(kategori)}\n\n` +
      `<b>Isi Pesan:</b>\n<i>${escapeTelegramHtml(pesan)}</i>\n\n` +
      `📅 <i>${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB</i>`;

    sendTelegramNotification(tgMsg).catch(() => {});

    return NextResponse.json({
      success: true,
      message: 'Jazakallahu khairan. Pesan Anda telah kami terima dan akan segera ditindaklanjuti oleh pengurus yayasan.',
    });
  } catch (error) {
    console.error('Contact error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan sistem.' }, { status: 500 });
  }
}
