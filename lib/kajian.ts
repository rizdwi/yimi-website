/**
 * Helper jadwal kajian untuk WEB UTAMA.
 *
 * Aturan: jadwal yang tanggalnya sudah terlewat disembunyikan dari web utama,
 * tetapi tetap tersimpan di CMS sebagai arsip histori (CMS memakai endpoint
 * /api/admin/kajian yang TIDAK memakai filter ini).
 */

/** Tanggal hari ini dalam WIB, format YYYY-MM-DD. */
export function tanggalHariIniWIB(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * true bila jadwal sudah terlewat (tanggal < hari ini WIB).
 * Jadwal hari ini tetap tampil seharian. Tanggal kosong/tidak valid
 * tidak disembunyikan (jangan buang data yang tidak bisa dinilai).
 */
export function isKajianTerlewat(tanggal?: string): boolean {
  if (!tanggal || tanggal.length < 10) return false;
  return tanggal.slice(0, 10) < tanggalHariIniWIB();
}

/** Saring daftar kajian: hanya yang belum terlewat (termasuk hari ini). */
export function saringKajianAktif<T extends { tanggal?: string }>(
  list: T[]
): T[] {
  return list.filter((item) => !isKajianTerlewat(item.tanggal));
}

export type KajianEventInput = {
  tanggal?: string;
  waktu?: string;
  jam_mulai?: string;
  jam_selesai?: string;
  tema?: string;
  pemateri?: string;
  tempat?: string;
  sifat?: string;
  status?: string;
  flyer_url?: string;
  gambar?: string;
};

function normalizeClock(raw?: string): string | null {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`;
}

export function extractKajianTimeRange(item: Pick<KajianEventInput, 'waktu' | 'jam_mulai' | 'jam_selesai'>): {
  start: string | null;
  end: string | null;
} {
  const startFromField = normalizeClock(item.jam_mulai);
  const endFromField = normalizeClock(item.jam_selesai);
  if (startFromField) {
    return { start: startFromField, end: endFromField };
  }

  const waktu = item.waktu || '';
  const matches = Array.from(waktu.matchAll(/\b(\d{1,2})[:.](\d{2})\b/g))
    .map((m) => normalizeClock(`${m[1]}:${m[2]}`))
    .filter((v): v is string => v !== null);

  return {
    start: matches[0] ?? null,
    end: matches[1] ?? null,
  };
}

/**
 * Bangun daftar Schema.org EducationEvent dari jadwal kajian aktif untuk
 * halaman /program/kajian (murni & mudah diuji terisolasi).
 */
export function buildKajianEventsJsonLd(
  list: KajianEventInput[],
  baseUrl: string
): Record<string, unknown>[] {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const events: Record<string, unknown>[] = [];

  for (const item of list) {
    const dateStr = item.tanggal?.slice(0, 10);
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !item.tema?.trim()) {
      continue;
    }

    const { start, end } = extractKajianTimeRange(item);
    const startDate = start ? `${dateStr}T${start}+07:00` : dateStr;
    const endDate = start && end ? `${dateStr}T${end}+07:00` : undefined;
    const rawImg = item.flyer_url || item.gambar;
    const imageUrl = rawImg
      ? rawImg.startsWith('http')
        ? rawImg
        : `${cleanBase}${rawImg.startsWith('/') ? rawImg : `/${rawImg}`}`
      : `${cleanBase}/images/banners/kajian.webp`;

    const descriptionParts = [item.tema.trim()];
    if (item.pemateri?.trim()) {
      descriptionParts.push(`bersama ${item.pemateri.trim()}`);
    }
    if (item.sifat?.trim()) {
      descriptionParts.push(item.sifat.trim());
    }

    events.push({
      '@type': 'EducationEvent',
      name: item.tema.trim(),
      description: descriptionParts.join(' - '),
      startDate,
      ...(endDate ? { endDate } : {}),
      eventStatus:
        item.status === 'batal'
          ? 'https://schema.org/EventCancelled'
          : 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      isAccessibleForFree: true,
      image: [imageUrl],
      url: `${cleanBase}/program/kajian`,
      location: {
        '@type': 'Place',
        name: item.tempat?.trim() || 'Sekretariat YIMI',
        address: {
          '@type': 'PostalAddress',
          streetAddress:
            'Perum Bumi Cikampek Baru Blok B3 No. 10, RT 002/RW 007, Desa Balonggandu, Kecamatan Jatisari',
          addressLocality: 'Karawang',
          addressRegion: 'Jawa Barat',
          postalCode: '41373',
          addressCountry: 'ID',
        },
      },
      organizer: { '@id': `${cleanBase}/#yayasan` },
      ...(item.pemateri?.trim()
        ? { performer: { '@type': 'Person', name: item.pemateri.trim() } }
        : {}),
    });
  }

  return events;
}
