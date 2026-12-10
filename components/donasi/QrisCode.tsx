'use client';

import { useEffect, useState } from 'react';

interface QrisCodeProps {
  /** Payload EMVCo/QRIS yang akan dienkode. */
  payload: string;
  size?: number;
  label?: string;
  className?: string;
}

/**
 * Merender payload QRIS sebagai SVG. Library QR dimuat dinamis (lazy)
 * agar tidak menambah beban bundle halaman.
 */
export function QrisCode({ payload, size = 220, label = 'Kode QR QRIS', className = '' }: QrisCodeProps) {
  const [svg, setSvg] = useState<string | null>(null);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    let batal = false;
    (async () => {
      try {
        const QRCode = (await import('qrcode')).default;
        const hasil = await QRCode.toString(payload, {
          type: 'svg',
          margin: 1,
          width: size,
          errorCorrectionLevel: 'M',
        });
        if (!batal) setSvg(hasil);
      } catch {
        if (!batal) setGagal(true);
      }
    })();
    return () => {
      batal = true;
    };
  }, [payload, size]);

  if (gagal) {
    return (
      <p className="text-xs text-yimi-red-600" role="alert">
        Gagal membuat kode QR. Silakan gunakan transfer bank.
      </p>
    );
  }

  if (!svg) {
    return (
      <div
        className="rounded-xl bg-neutral-100 animate-pulse"
        style={{ width: size, height: size }}
        aria-hidden="true"
      />
    );
  }

  // SVG murni hasil generator QR dari payload milik yayasan sendiri — aman dirender.
  return (
    <div
      className={className}
      role="img"
      aria-label={label}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
