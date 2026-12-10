'use client';

import { useEffect, useMemo, useState } from 'react';
import { X, MessageCircle, QrCode, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { QrisCode } from './QrisCode';
import { buildDynamicQris, getQrisMerchantName, isQrisPayload } from '@/lib/qris';
import { formatRupiah } from '@/lib/format';

export interface PaketWakafPilihan {
  nama: string;
  /** Nominal paket; 0 berarti donatur mengisi nominal bebas. */
  nominal: number;
  deskripsi: string;
}

interface QrisDinamisModalProps {
  paket: PaketWakafPilihan;
  /** String QRIS statis resmi yayasan (dari site.json / CMS). */
  qrisString: string;
  bank: { nama: string; rekening: string; an: string };
  waNumber: string;
  onClose: () => void;
}

function hanyaDigit(nilai: string): string {
  return nilai.replace(/[^0-9]/g, '');
}

/**
 * Modal QRIS dinamis: "Pilih Paket" -> QR dengan nominal paket terkunci.
 * Tanpa string QRIS resmi, modal menampilkan opsi transfer bank — tidak
 * pernah menampilkan QR palsu.
 */
export function QrisDinamisModal({ paket, qrisString, bank, waNumber, onClose }: QrisDinamisModalProps) {
  const nominalTerkunci = paket.nominal > 0;
  const [nominalBebas, setNominalBebas] = useState('');
  const [tampilkanQr, setTampilkanQr] = useState(nominalTerkunci);

  const qrisValid = isQrisPayload(qrisString);
  const nominalAktif = nominalTerkunci ? paket.nominal : Number(hanyaDigit(nominalBebas) || 0);

  const hasil = useMemo(() => {
    if (!qrisValid || !tampilkanQr || nominalAktif <= 0) return { payload: null as string | null, galat: null as string | null };
    try {
      return { payload: buildDynamicQris(qrisString, nominalAktif), galat: null as string | null };
    } catch (err) {
      return { payload: null as string | null, galat: err instanceof Error ? err.message : 'Gagal membuat QRIS.' };
    }
  }, [qrisString, qrisValid, tampilkanQr, nominalAktif]);

  const namaMerchant = useMemo(
    () => (hasil.payload ? getQrisMerchantName(hasil.payload) : null),
    [hasil.payload],
  );

  // Kunci scroll body + tutup dengan Escape, seperti pola modal lain di repo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const semula = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = semula;
    };
  }, [onClose]);

  const waPesan =
    nominalAktif > 0
      ? `Bismillah, saya ingin konfirmasi donasi Pembebasan Lahan YIMI.\nPaket: ${paket.nama}\nNominal: ${formatRupiah(nominalAktif)}\nTanggal Transfer: [Tanggal]\nBukti transfer terlampir. Jazakumullahu khairan.`
      : `Bismillah, saya ingin konfirmasi donasi Pembebasan Lahan YIMI.\nPaket: ${paket.nama}\nNominal: Rp [Nominal]\nTanggal Transfer: [Tanggal]\nBukti transfer terlampir. Jazakumullahu khairan.`;
  const waConfirmUrl = `https://wa.me/${waNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(waPesan)}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-yimi-blue-800/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Wakaf via QRIS — ${paket.nama}`}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 flex flex-col items-center gap-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-600 flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Tutup"
        >
          <X className="w-5 h-5" />
        </button>

        <Badge variant="yellow">Wakaf via QRIS</Badge>
        <h3 className="text-xl font-extrabold text-yimi-blue-800 text-center -mt-2">
          {paket.nama}
        </h3>

        {!qrisValid ? (
          /* Tanpa string QRIS resmi: jujur katakan belum tersedia, arahkan ke transfer. */
          <div className="w-full flex flex-col items-center gap-3 text-center py-4">
            <div className="w-14 h-14 rounded-2xl bg-yimi-blue-50 text-yimi-blue-600 flex items-center justify-center">
              <QrCode className="w-7 h-7" />
            </div>
            <p className="text-sm text-neutral-600 leading-relaxed">
              QRIS dinamis segera hadir. Sementara ini, salurkan wakaf via transfer ke
              rekening resmi:
            </p>
            <div className="w-full p-4 rounded-2xl bg-yimi-blue-50/70 border border-yimi-blue-600/20 text-left">
              <p className="text-sm font-bold text-yimi-blue-800">{bank.nama}</p>
              <p className="font-mono text-lg font-extrabold text-yimi-blue-800 tracking-wider">
                {bank.rekening}
              </p>
              <p className="text-xs text-neutral-500">a.n. {bank.an}</p>
            </div>
          </div>
        ) : nominalTerkunci || tampilkanQr ? (
          <>
            <p className="text-3xl font-extrabold text-yimi-blue-800 font-mono -mt-1">
              {formatRupiah(nominalAktif)}
            </p>
            <p className="text-xs text-neutral-500 -mt-3 text-center">
              Nominal terkunci — pastikan jumlah di aplikasi sama persis.
            </p>

            <div className="bg-white p-3 rounded-2xl border border-neutral-200 shadow-xs">
              {hasil.galat ? (
                <p className="text-xs text-yimi-red-600 max-w-[220px] text-center" role="alert">
                  {hasil.galat}
                </p>
              ) : hasil.payload ? (
                <QrisCode payload={hasil.payload} size={220} label={`QRIS wakaf ${formatRupiah(nominalAktif)}`} />
              ) : null}
            </div>

            {namaMerchant && (
              <p className="text-xs text-neutral-500 text-center flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-yimi-green-600" />
                Dana masuk ke: <strong className="text-neutral-700">{namaMerchant}</strong>
              </p>
            )}
            <p className="text-[11px] text-neutral-400 text-center">
              Pindai dengan aplikasi M-Banking / E-Wallet apa pun.
            </p>
            {!nominalTerkunci && (
              <button
                type="button"
                onClick={() => {
                  setTampilkanQr(false);
                  setNominalBebas('');
                }}
                className="text-xs font-semibold text-yimi-blue-600 hover:text-yimi-blue-800 underline underline-offset-2 cursor-pointer"
              >
                Ubah nominal
              </button>
            )}
          </>
        ) : (
          /* Paket nominal bebas: donatur mengisi nominal dulu. */
          <div className="w-full flex flex-col gap-3">
            <label htmlFor="nominal-bebas" className="text-sm font-semibold text-neutral-700">
              Masukkan nominal wakaf (Rp)
            </label>
            <input
              id="nominal-bebas"
              type="text"
              inputMode="numeric"
              value={nominalBebas}
              onChange={(e) => setNominalBebas(hanyaDigit(e.target.value).slice(0, 13))}
              placeholder="cth: 250000"
              className="w-full h-12 px-4 rounded-xl border-2 border-neutral-200 focus:border-yimi-blue-600 outline-none font-mono text-lg text-yimi-blue-800"
            />
            {nominalBebas && (
              <p className="text-sm text-neutral-500">
                = <strong className="text-yimi-blue-800 font-mono">{formatRupiah(Number(nominalBebas))}</strong>
              </p>
            )}
            <Button
              variant="secondary"
              size="md"
              className="w-full"
              disabled={nominalAktif <= 0}
              onClick={() => setTampilkanQr(true)}
            >
              Tampilkan QRIS
            </Button>
          </div>
        )}

        <Button href={waConfirmUrl} variant="outline" size="sm" className="w-full flex items-center justify-center gap-2">
          <MessageCircle className="w-4 h-4 text-yimi-green-500" />
          <span>Konfirmasi via WhatsApp</span>
        </Button>
      </div>
    </div>
  );
}
