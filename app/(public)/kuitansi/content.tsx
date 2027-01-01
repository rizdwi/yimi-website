'use client';

import React, { Suspense, useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Printer,
  ShieldCheck,
  Share2,
  Check,
  ArrowLeft,
  Search,
  Loader2,
  FileSearch,
  Clock,
} from 'lucide-react';
import { formatRupiah, formatTanggal, terbilangRupiah } from '@/lib/format';
import { StarOrnament } from '@/components/ui/StarOrnament';

type ReceiptState = {
  refId: string;
  nama: string;
  nominal: number;
  program: string;
  tanggal: string;
  bank?: string;
  status: 'terverifikasi' | 'menunggu' | 'tautan';
};

function KuitansiInner() {
  const searchParams = useSearchParams();
  const [copied, setCopied] = useState(false);

  const paramRef = (searchParams.get('ref') || '').trim();
  const paramNama = (searchParams.get('nama') || '').trim();
  const paramNom = Number(searchParams.get('nom')) || 0;
  const paramProg = (searchParams.get('prog') || '').trim();
  const paramTgl = (searchParams.get('tgl') || '').trim();

  const hasSharedParams = Boolean(paramRef && paramNom > 0);

  const [searchInput, setSearchInput] = useState(paramRef);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptState | null>(
    hasSharedParams
      ? {
          refId: paramRef,
          nama: paramNama || 'Muhsinin YIMI',
          nominal: paramNom,
          program: paramProg || 'Infaq & Wakaf YIMI',
          tanggal: paramTgl,
          status: 'tautan',
        }
      : null
  );

  const lookupRef = useCallback(async (code: string, silentNotFound = false) => {
    const clean = code.trim();
    if (!clean) return;
    setSearching(true);
    setSearchMsg(null);
    try {
      const res = await fetch(`/api/donasi/kuitansi?ref=${encodeURIComponent(clean)}`);
      const json = await res.json();
      if (res.ok && json.found && json.receipt) {
        setReceipt({
          refId: json.receipt.ref_id,
          nama: json.receipt.nama,
          nominal: Number(json.receipt.nominal) || 0,
          program: json.receipt.program,
          tanggal: json.receipt.tanggal || '',
          bank: json.receipt.bank,
          status: json.receipt.status === 'terverifikasi' ? 'terverifikasi' : 'menunggu',
        });
        setSearchMsg({ type: 'success', text: `Data kuitansi ditemukan untuk ${json.receipt.ref_id}` });
      } else if (!silentNotFound) {
        setReceipt(null);
        setSearchMsg({
          type: 'error',
          text: json.message || 'Nomor registrasi tidak ditemukan. Pastikan format YIMI-...',
        });
      }
    } catch {
      if (!silentNotFound) {
        setSearchMsg({ type: 'error', text: 'Gagal menghubungkan ke server verifikasi.' });
      }
    } finally {
      setSearching(false);
    }
  }, []);

  // Jika URL menyertakan ?ref=..., verifikasi otomatis ke server
  useEffect(() => {
    if (paramRef) {
      setSearchInput(paramRef);
      lookupRef(paramRef, hasSharedParams);
    }
  }, [paramRef, hasSharedParams, lookupRef]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookupRef(searchInput);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopy = () => {
    if (!receipt) return;
    const shareUrl = `${window.location.origin}/kuitansi?ref=${encodeURIComponent(receipt.refId)}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const isWakaf = receipt
    ? receipt.program.toLowerCase().includes('lahan') || receipt.program.toLowerCase().includes('wakaf')
    : false;
  const terbilangText = receipt ? terbilangRupiah(receipt.nominal) : '';
  const formattedNominal = receipt ? formatRupiah(receipt.nominal) : '';
  const tanggalFormatted = receipt?.tanggal ? formatTanggal(receipt.tanggal) : '—';
  const estimasiM2 = receipt && isWakaf ? (receipt.nominal / 500000).toFixed(1) : null;

  const statusLabel =
    receipt?.status === 'terverifikasi'
      ? 'Terverifikasi Bendahara'
      : receipt?.status === 'menunggu'
        ? 'Tercatat Sistem (Menunggu Verifikasi)'
        : 'Tautan Kuitansi Donasi';

  return (
    <div className="px-4 print:p-0 print:bg-white">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Navigation & Action Bar (Hidden on print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link
            href="/donasi"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-yimi-blue-700 hover:text-yimi-blue-900 transition"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali ke Halaman Donasi</span>
          </Link>
          {receipt && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-neutral-300 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition shadow-2xs cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Tautan Tersalin' : 'Bagikan'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-yimi-blue-600 hover:bg-yimi-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cetak / Simpan PDF</span>
              </button>
            </div>
          )}
        </div>

        {/* Search / Lookup Kuitansi Mandiri (Hidden on print) */}
        <div className="bg-white rounded-2xl border border-neutral-200 p-4 shadow-2xs print:hidden">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <label htmlFor="kuitansi-ref-input" className="sr-only">
                Nomor Registrasi Kuitansi (Ref ID)
              </label>
              <Search
                className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="kuitansi-ref-input"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Masukkan nomor registrasi kuitansi (contoh: YIMI-2026-...)"
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-yimi-blue-500 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !searchInput.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-yimi-blue-600 hover:bg-yimi-blue-700 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
            >
              {searching ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Memeriksa...</span>
                </>
              ) : (
                <span>Cari Kuitansi</span>
              )}
            </button>
          </form>
          {searchMsg && (
            <p className={`text-xs mt-2 font-medium ${searchMsg.type === 'success' ? 'text-emerald-700' : 'text-rose-600'}`}>
              {searchMsg.text}
            </p>
          )}
        </div>

        {/* Empty State bila belum ada Ref ID */}
        {!receipt ? (
          <div className="bg-white rounded-3xl border border-neutral-200 shadow-xs p-8 sm:p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-yimi-blue-50 text-yimi-blue-600 flex items-center justify-center mx-auto">
              <FileSearch className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg sm:text-xl font-extrabold text-yimi-blue-800">
                Masukkan Nomor Registrasi Kuitansi
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                Ketik kode referensi berawalan <span className="font-mono font-bold text-yimi-blue-800">YIMI-...</span> yang Anda terima setelah mengisi formulir konfirmasi donasi untuk melihat, memverifikasi, atau mencetak ulang E-Kuitansi &amp; Sertifikat Wakaf resmi.
              </p>
            </div>
            <div className="pt-2">
              <Link
                href="/donasi"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yimi-blue-600 hover:bg-yimi-blue-700 text-white text-xs font-bold transition shadow-xs"
              >
                <span>Belum Konfirmasi? Buka Halaman Donasi</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Kartu Sertifikat / Kuitansi */}
            <div className="bg-white rounded-3xl shadow-xl border border-neutral-200 overflow-hidden relative p-8 sm:p-12 print:border-none print:shadow-none print:p-6">
              {/* Ornamen Garis Pinggir Ganda Islami */}
              <div className="absolute inset-4 border-2 border-yimi-blue-600/20 rounded-2xl pointer-events-none" />
              <div className="absolute inset-5 border border-yimi-blue-600/10 rounded-xl pointer-events-none" />

              {/* Header Lembaga */}
              <div className="text-center relative z-10 pb-6 border-b border-neutral-200">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <StarOrnament className="w-6 h-6 text-yimi-blue-600" />
                  <span className="font-mono text-xs font-black tracking-widest uppercase text-yimi-blue-600">
                    YAYASAN INSAN MUSLIM ISTIQOMAH
                  </span>
                  <StarOrnament className="w-6 h-6 text-yimi-blue-600" />
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-yimi-blue-900 tracking-tight">
                  {isWakaf ? 'SERTIFIKAT WAKAF LAHAN DAKWAH' : 'TANDA TERIMA & KUITANSI INFAQ'}
                </h2>
                <p className="text-[11px] text-neutral-500 mt-1 max-w-md mx-auto">
                  Perum Bumi Cikampek Baru Blok B3 No. 10, RT 002/RW 007, Desa Balonggandu, Kecamatan Jatisari, Kabupaten Karawang, Jawa Barat 41373
                </p>
                <div className="inline-flex items-center gap-1.5 mt-2.5 px-3 py-0.5 rounded-full bg-yimi-blue-50 border border-yimi-blue-100 text-[10px] font-mono font-bold text-yimi-blue-700">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                  <span>No. Registrasi: {receipt.refId}</span>
                </div>
              </div>

              {/* Badan Kuitansi */}
              <div className="mt-6 space-y-4 text-xs sm:text-sm text-neutral-700 relative z-10">
                <p className="text-center text-xs text-neutral-500 italic pb-1">
                  Alhamdulillah, telah diterima titipan amanah infaq dan wakaf dari muhsinin:
                </p>

                {/* Nama Donatur */}
                <div className="bg-neutral-50/60 rounded-2xl p-4 border border-neutral-200/90 shadow-2xs">
                  <div className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                    {isWakaf ? 'Nama Pewakaf (Wakif)' : 'Nama Donatur (Muhsinin)'}
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold text-yimi-blue-900 mt-0.5">
                    {receipt.nama}
                  </div>
                </div>

                {/* Rincian Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-neutral-50/80 rounded-2xl p-3.5 border border-neutral-200/80">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">
                      Peruntukan Program
                    </span>
                    <span className="font-bold text-neutral-800 mt-0.5 block">
                      {receipt.program}
                    </span>
                    {estimasiM2 && Number(estimasiM2) > 0 && (
                      <span className="inline-block mt-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                        Setara dengan ± {estimasiM2} m² Lahan
                      </span>
                    )}
                  </div>

                  <div className="bg-neutral-50/80 rounded-2xl p-3.5 border border-neutral-200/80">
                    <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">
                      Tanggal Transaksi
                    </span>
                    <span className="font-bold text-neutral-800 mt-0.5 block">
                      {tanggalFormatted}
                    </span>
                    <span className="text-[10px] text-neutral-500 block mt-1">
                      Metode: {receipt.bank || 'Transfer Rekening Bank Resmi'}
                    </span>
                  </div>
                </div>

                {/* Nominal Kotak Utama */}
                <div className="bg-yimi-blue-50/70 rounded-2xl p-5 border border-yimi-blue-200 text-center">
                  <span className="text-[11px] font-bold text-yimi-blue-700 uppercase tracking-wider block">
                    Jumlah Donasi Disalurkan
                  </span>
                  <div className="font-mono text-2xl sm:text-3xl font-black text-yimi-blue-900 tracking-tight mt-1">
                    {formattedNominal}
                  </div>
                  <div className="text-xs font-semibold text-yimi-blue-700 mt-1 italic">
                    Terbilang: &ldquo;{terbilangText}&rdquo;
                  </div>
                </div>

                {/* Kutipan Hadits Shahih */}
                <div className="pt-2 text-center border-t border-neutral-200 text-neutral-500">
                  <p className="text-[11px] italic leading-relaxed text-neutral-600">
                    &ldquo;Jika seseorang meninggal dunia, maka terputuslah amalannya kecuali tiga perkara: sedekah jariyah, ilmu yang dimanfaatkan, atau doa anak yang shalih.&rdquo;
                  </p>
                  <span className="text-[10px] font-bold text-neutral-500 block mt-0.5">
                    (HR. Muslim No. 1631)
                  </span>
                </div>

                {/* Tanda Tangan & Cap Stempel Digital */}
                <div className="pt-4 flex items-end justify-between px-2">
                  <div className="text-left text-[10px] text-neutral-500 space-y-0.5">
                    <div>Dokumen Sah Elektronik</div>
                    <div>Yayasan Insan Muslim Istiqomah</div>
                    <div>Status: {statusLabel}</div>
                  </div>

                  <div className="text-center relative">
                    <div
                      className={`w-20 h-20 rounded-full border-2 border-dashed flex flex-col items-center justify-center mx-auto transform -rotate-12 bg-white/70 shadow-2xs ${
                        receipt.status === 'terverifikasi'
                          ? 'border-emerald-600/70 text-emerald-700'
                          : 'border-amber-600/70 text-amber-700'
                      }`}
                    >
                      {receipt.status === 'terverifikasi' ? (
                        <ShieldCheck className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Clock className="w-5 h-5 text-amber-600" aria-hidden="true" />
                      )}
                      <span className="text-[8px] font-black uppercase tracking-wider mt-0.5">
                        {receipt.status === 'terverifikasi' ? 'TERVERIFIKASI' : 'TERCATAT'}
                      </span>
                      <span className="text-[7px] font-bold">YIMI PUSAT</span>
                    </div>
                    <div className="mt-1 text-xs font-bold text-yimi-blue-900">
                      Pengurus Yayasan
                    </div>
                    <div className="text-[10px] text-neutral-500">
                      Divisi Keuangan &amp; Wakaf
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Action Bar (Hidden on print) */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-neutral-200 shadow-sm print:hidden">
              <div className="text-xs text-neutral-600 text-center sm:text-left">
                Simpan bukti kuitansi ini sebagai arsip donasi resmi Yayasan YIMI.
              </div>
              <button
                type="button"
                onClick={handlePrint}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-yimi-blue-600 hover:bg-yimi-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cetak / Simpan PDF</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function KuitansiContent() {
  return (
    <Suspense fallback={<div className="px-4 py-12 text-center text-xs text-neutral-600">Memuat data kuitansi...</div>}>
      <KuitansiInner />
    </Suspense>
  );
}
