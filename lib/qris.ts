/**
 * lib/qris.ts — Utilitas QRIS dinamis (EMVCo Merchant Presented QR).
 *
 * Mengubah string QRIS STATIS milik yayasan menjadi QRIS DINAMIS dengan
 * nominal terkunci: field 01 (Point of Initiation) 11 -> 12, field 53
 * (mata uang) = 360 (IDR), field 54 (nominal) diisi, lalu CRC16 (field 63)
 * dihitung ulang. Dana tetap masuk ke rekening merchant yang sama —
 * tidak ada payment gateway / pihak ketiga yang terlibat.
 *
 * String QRIS statis HANYA boleh berasal dari content/site.json
 * (donasi.qrisString) atau override CMS (qris_string), yaitu hasil pindaian
 * stiker/kartu QRIS resmi milik yayasan. Jangan pernah memakai string palsu.
 */

export interface QrisField {
  /** ID field 2 digit, mis. "01", "54", "63". */
  id: string;
  value: string;
}

const CRC16_POLY = 0x1021;
const CRC16_INIT = 0xffff;
const MAX_AMOUNT_DIGITS = 13; // batas field 54 EMVCo

/**
 * CRC-16/CCITT-FALSE atas string ASCII. Vektor uji standar:
 * crc16Ccitt("123456789") === "29B1".
 */
export function crc16Ccitt(data: string): string {
  let crc = CRC16_INIT;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ CRC16_POLY) : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Urai payload EMVCo menjadi daftar field TLV. Melempar jika format rusak. */
export function parseQris(payload: string): QrisField[] {
  const fields: QrisField[] = [];
  let i = 0;
  while (i < payload.length) {
    if (i + 4 > payload.length) {
      throw new Error('Payload QRIS terpotong: header field tidak lengkap.');
    }
    const id = payload.slice(i, i + 2);
    const lenStr = payload.slice(i + 2, i + 4);
    if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(lenStr)) {
      throw new Error(`Payload QRIS rusak pada posisi ${i}: ID/panjang bukan angka.`);
    }
    const len = parseInt(lenStr, 10);
    const value = payload.slice(i + 4, i + 4 + len);
    if (value.length !== len) {
      throw new Error(`Payload QRIS terpotong pada field ${id}: panjang ${len} tidak terpenuhi.`);
    }
    fields.push({ id, value });
    i += 4 + len;
  }
  return fields;
}

/**
 * Pemeriksaan bentuk cepat: diawali Payload Format Indicator "000201"
 * dan diakhiri field CRC "63" + 4 hex. Tidak menjamin CRC-nya benar —
 * gunakan verifyQrisCrc() untuk itu.
 */
export function isQrisPayload(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const s = value.trim();
  return (
    s.length >= 24 &&
    s.startsWith('000201') &&
    /^[\x20-\x7e]+$/.test(s) &&
    /6304[0-9a-fA-F]{4}$/.test(s)
  );
}

/** Verifikasi checksum CRC16 (field 63) sebuah payload. */
export function verifyQrisCrc(payload: string): boolean {
  const s = payload.trim();
  if (!isQrisPayload(s)) return false;
  const body = s.slice(0, -4);
  if (!body.endsWith('6304')) return false;
  return crc16Ccitt(body).toUpperCase() === s.slice(-4).toUpperCase();
}

/** Ambil nilai field tingkat-atas (mis. "59" = nama merchant). */
export function getQrisField(payload: string, id: string): string | null {
  try {
    const field = parseQris(payload.trim()).find((f) => f.id === id);
    return field ? field.value : null;
  } catch {
    return null;
  }
}

/** Nama merchant (field 59) — ditampilkan agar donatur yakin penerimanya benar. */
export function getQrisMerchantName(payload: string): string | null {
  return getQrisField(payload, '59');
}

/**
 * Bangun payload QRIS DINAMIS dari string QRIS statis + nominal rupiah.
 * Nominal harus bilangan bulat positif (rupiah tanpa sen).
 */
export function buildDynamicQris(staticPayload: string, amountIdr: number): string {
  const clean = typeof staticPayload === 'string' ? staticPayload.trim() : '';
  if (!isQrisPayload(clean)) {
    throw new Error('String QRIS tidak valid: bukan payload EMVCo/QRIS.');
  }
  if (!verifyQrisCrc(clean)) {
    throw new Error('String QRIS tidak valid: checksum CRC16 tidak cocok (kemungkinan salah salin).');
  }
  if (!Number.isFinite(amountIdr) || amountIdr <= 0) {
    throw new Error('Nominal harus lebih dari Rp 0.');
  }
  if (!Number.isInteger(amountIdr)) {
    throw new Error('Nominal harus bilangan bulat rupiah.');
  }
  const amountStr = String(amountIdr);
  if (amountStr.length > MAX_AMOUNT_DIGITS) {
    throw new Error(`Nominal melebihi batas ${MAX_AMOUNT_DIGITS} digit QRIS.`);
  }

  const fields = parseQris(clean).filter((f) => f.id !== '63'); // CRC dihitung ulang
  const setField = (id: string, value: string) => {
    const existing = fields.find((f) => f.id === id);
    if (existing) existing.value = value;
    else fields.push({ id, value });
  };

  setField('01', '12'); // 11 (statis) -> 12 (dinamis)
  setField('53', '360'); // IDR
  setField('54', amountStr); // nominal terkunci

  // EMVCo: field terurut menaik berdasarkan ID.
  fields.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));

  const body =
    fields
      .map((f) => f.id + String(f.value.length).padStart(2, '0') + f.value)
      .join('') + '6304';

  return body + crc16Ccitt(body);
}
