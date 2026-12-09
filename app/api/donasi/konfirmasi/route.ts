import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase-admin';
import { sendTelegramNotification } from '@/lib/telegram';
import { formatRupiah } from '@/lib/format';
import {
  escapeTelegramHtml,
  getClientIp,
  isSafeStorageImageUrl,
} from '@/lib/security';
import { verifyTurnstileToken } from '@/lib/turnstile';

function hashIpDaily(rawIp: string): string {
  const todayUtc = new Date().toISOString().split('T')[0];
  return crypto
    .createHash('sha256')
    .update(`${rawIp}:${todayUtc}:yimi-donasi`)
    .digest('hex')
    .slice(0, 16);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
    }

    // Anti-Spam Honeypot check
    if (body.website_trap || body._hp) {
      return NextResponse.json({
        success: true,
        ref_id: 'YIMI-REF-0000',
        message: 'Konfirmasi donasi Anda telah kami terima.',
      });
    }

    const clientIp = getClientIp(req);
    const turnstileCheck = await verifyTurnstileToken({
      token: body.turnstileToken ?? body['cf-turnstile-response'],
      expectedAction: 'donation_confirm',
      remoteip: clientIp,
    });
    if (!turnstileCheck.ok) {
      return NextResponse.json(
        { error: 'Verifikasi keamanan gagal atau kedaluwarsa. Silakan ulangi konfirmasi donasi.' },
        { status: 403 }
      );
    }

    const nama = String(body.nama || '').trim().slice(0, 120);
    const isAnonim = !!body.is_anonim;
    const whatsapp = String(body.whatsapp || '').trim().slice(0, 32);
    const program = String(body.program || 'Umum').trim().slice(0, 120);
    const nominal = Number(body.nominal);
    const bankTujuan = 'BSI';
    const rawTanggal = String(body.tanggal_transfer || '').trim();
    const tanggalTransfer = /^\d{4}-\d{2}-\d{2}$/.test(rawTanggal)
      ? rawTanggal
      : new Date().toISOString().split('T')[0];
    const rawBuktiUrl = String(body.bukti_transfer_url || '').trim().slice(0, 500);
    const buktiTransferUrl = rawBuktiUrl && isSafeStorageImageUrl(rawBuktiUrl) ? rawBuktiUrl : '';
    const doa = String(body.doa || '').trim().slice(0, 500);

    if (!nama) {
      return NextResponse.json({ error: 'Nama donatur wajib diisi.' }, { status: 400 });
    }

    if (!whatsapp || !/^[+\d\s()-]{8,25}$/.test(whatsapp)) {
      return NextResponse.json({ error: 'Nomor WhatsApp tidak valid.' }, { status: 400 });
    }

    if (!Number.isFinite(nominal) || nominal <= 0 || nominal > 10_000_000_000) {
      return NextResponse.json({ error: 'Nominal donasi harus antara Rp 1 hingga Rp 10 miliar.' }, { status: 400 });
    }

    // Buat nomor registrasi referensi acak kriptografis (8 hex = 4,3 miliar kombinasi/hari)
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    const refId = `YIMI-${dateStr}-${randomSuffix}`;

    const ipHash = hashIpDaily(clientIp);

    // 1. Catat ke tabel kontak_inbox agar admin dapat membaca dan mengelola secara penuh
    const payloadPesan = JSON.stringify({
      ref_id: refId,
      nama_asli: nama,
      is_anonim: isAnonim,
      nama_tampil: isAnonim ? 'Hamba Allah' : nama,
      whatsapp,
      program,
      nominal,
      bank_tujuan: bankTujuan,
      tanggal_transfer: tanggalTransfer,
      bukti_transfer_url: buktiTransferUrl || null,
      doa: doa || null,
    });

    const { error: inboxError } = await supabase.from('kontak_inbox').insert({
      nama: isAnonim ? `${nama} (Anonim: Hamba Allah)` : nama,
      kontak: whatsapp,
      kategori: `Konfirmasi Donasi: ${program}`,
      pesan: payloadPesan,
      status: 'baru',
      dibaca: false,
      ip_address: ipHash,
      created_at: new Date().toISOString(),
    });

    if (inboxError) {
      console.warn('Gagal menyimpan konfirmasi ke kontak_inbox:', inboxError);
    }

    // 2. Catat ke tabel donasi_konfirmasi Supabase
    try {
      await supabase.from('donasi_konfirmasi').insert({
        nama_donatur: isAnonim ? `${nama} (Hamba Allah)` : nama,
        nomor_whatsapp: whatsapp,
        program,
        nominal,
        bank_tujuan: bankTujuan,
        tanggal_transfer: tanggalTransfer,
        bukti_transfer_url: buktiTransferUrl || null,
        catatan: doa ? `Doa: ${doa} [Ref: ${refId}]` : `[Ref: ${refId}]`,
        status_verifikasi: 'menunggu',
      });
    } catch (e) {
      console.warn('Gagal menyimpan ke donasi_konfirmasi:', e);
    }

    // 3. Notifikasi instan ke Telegram pengurus (non-blocking)
    const formattedNominal = formatRupiah(nominal);
    const donorDisplay = isAnonim
      ? `${escapeTelegramHtml(nama)} (<i>Tampil sebagai Hamba Allah</i>)`
      : escapeTelegramHtml(nama);

    let tgMsg = `💰 <b>Konfirmasi Donasi Baru Masuk!</b>\n` +
      `━━━━━━━━━━━━━━━━━━━\n` +
      `<b>No. Registrasi:</b> <code>${refId}</code>\n` +
      `<b>Nama Donatur:</b> ${donorDisplay}\n` +
      `<b>WhatsApp:</b> ${escapeTelegramHtml(whatsapp)}\n` +
      `<b>Program:</b> <b>${escapeTelegramHtml(program)}</b>\n` +
      `<b>Nominal:</b> <b>${formattedNominal}</b>\n` +
      `<b>Bank Tujuan:</b> ${escapeTelegramHtml(bankTujuan)}\n` +
      `<b>Tanggal Transfer:</b> ${escapeTelegramHtml(tanggalTransfer)}\n`;

    if (doa) {
      tgMsg += `\n<b>Doa / Titipan Pesan:</b>\n<i>"${escapeTelegramHtml(doa)}"</i>\n`;
    }

    if (buktiTransferUrl) {
      tgMsg += `\n📎 <b>Bukti Transfer:</b> <a href="${escapeTelegramHtml(buktiTransferUrl)}">Lihat Foto Bukti</a>\n`;
    }

    tgMsg += `\n📅 <i>${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB</i>`;

    sendTelegramNotification(tgMsg).catch(() => {});

    return NextResponse.json({
      success: true,
      ref_id: refId,
      data: {
        ref_id: refId,
        nama: isAnonim ? 'Hamba Allah' : nama,
        nama_asli: nama,
        is_anonim: isAnonim,
        whatsapp,
        program,
        nominal,
        bank_tujuan: bankTujuan,
        tanggal_transfer: tanggalTransfer,
        doa,
      },
      message: 'Jazakallahu khairan. Konfirmasi donasi Anda telah kami terima dan tercatat di sistem yayasan.',
    });
  } catch (error) {
    console.error('Donasi konfirmasi error:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan sistem saat memproses konfirmasi donasi.' }, { status: 500 });
  }
}
