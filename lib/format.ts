export function formatRupiah(amount: number): string {
  if (amount === 0) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTanggal(dateString: string): string {
  if (!dateString || !dateString.trim()) return '';
  try {
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateString.trim())
      ? `${dateString.trim()}T00:00:00+07:00`
      : dateString;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return dateString;
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    }).format(date);
  } catch {
    return dateString;
  }
}

/**
 * Potong teks pada batas kata (tidak memotong di tengah kata).
 */
export function truncateWordBoundary(text: string, maxLength: number): string {
  const clean = (text || '').trim().replace(/\s+/g, ' ');
  if (!clean || clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > Math.floor(maxLength * 0.5) ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[.,;:\-–—]+$/, '').trim()}…`;
}

/**
 * Format tampilan nomor WhatsApp Indonesia secara konsisten (mis. +62 812-1936-2077).
 */
export function formatWhatsAppDisplay(raw: string): string {
  const digits = (raw || '').replace(/[^0-9]/g, '');
  if (!digits) return raw || '';
  const local = digits.startsWith('62')
    ? digits.slice(2)
    : digits.startsWith('0')
      ? digits.slice(1)
      : digits;
  if (local.length === 11) {
    return `+62 ${local.slice(0, 3)}-${local.slice(3, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `+62 ${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`;
  }
  if (local.length === 12) {
    return `+62 ${local.slice(0, 3)}-${local.slice(3, 7)}-${local.slice(7)}`;
  }
  return `+62 ${local}`;
}

export function formatPersen(current: number, target: number): number {
  if (!target || target <= 0) return 0;
  const p = Math.round((current / target) * 1000) / 10;
  return Math.min(100, Math.max(0, p));
}

/**
 * Konversi angka ke kalimat terbilang Bahasa Indonesia
 */
export function terbilangRupiah(nominal: number): string {
  if (nominal <= 0 || isNaN(nominal)) return 'Nol Rupiah';

  const angka = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];

  function bilang(n: number): string {
    if (n < 12) return angka[n];
    if (n < 20) return bilang(n - 10) + ' Belas';
    if (n < 100) return bilang(Math.floor(n / 10)) + ' Puluh ' + bilang(n % 10);
    if (n < 200) return 'Seratus ' + bilang(n - 100);
    if (n < 1000) return bilang(Math.floor(n / 100)) + ' Ratus ' + bilang(n % 100);
    if (n < 2000) return 'Seribu ' + bilang(n - 1000);
    if (n < 1000000) return bilang(Math.floor(n / 1000)) + ' Ribu ' + bilang(n % 1000);
    if (n < 1000000000) return bilang(Math.floor(n / 1000000)) + ' Juta ' + bilang(n % 1000000);
    if (n < 1000000000000) return bilang(Math.floor(n / 1000000000)) + ' Miliar ' + bilang(n % 1000000000);
    return bilang(Math.floor(n / 1000000000000)) + ' Triliun ' + bilang(n % 1000000000000);
  }

  const hasil = bilang(Math.floor(nominal)).replace(/\s+/g, ' ').trim();
  return `${hasil} Rupiah`;
}
