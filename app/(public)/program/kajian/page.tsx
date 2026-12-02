import type { Metadata } from 'next';
import { constructMetadata, getSiteUrl } from '@/lib/seo';
import { getActiveKajian } from '@/lib/home-data';
import { buildKajianEventsJsonLd } from '@/lib/kajian';
import { FaqJsonLd } from '@/components/seo/FaqJsonLd';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import KajianProgramPage from './content';

export const revalidate = 60;

// Metadata unik per halaman (wajib: satu title & description unik, canonical).
export const metadata: Metadata = constructMetadata({
  title: 'Tempat Kajian Sunnah Karawang & Cikampek',
  description:
    'Jadwal kajian sunnah rutin Yayasan YIMI di Karawang & Cikampek: pembahasan aqidah, fiqih ibadah, dan adab sesuai pemahaman Salafus Shalih. Gratis.',
  image: '/images/banners/kajian.webp',
  canonical: '/program/kajian',
});

export default async function Page() {
  const activeKajian = await getActiveKajian();
  const baseUrl = getSiteUrl();
  const kajianEvents = buildKajianEventsJsonLd(activeKajian, baseUrl);
  const eventsJsonLd =
    kajianEvents.length > 0
      ? {
          '@context': 'https://schema.org',
          '@graph': kajianEvents,
        }
      : null;

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Beranda', item: '/' },
          { name: 'Program Kerja', item: '/program' },
          { name: 'Tempat Kajian Sunnah', item: '/program/kajian' },
        ]}
      />
      {eventsJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(eventsJsonLd) }}
        />
      )}
      <FaqJsonLd
        faqs={[
          {
            question: 'Di mana tempat kajian Sunnah di Karawang?',
            answer:
              'Yayasan Insan Muslim Istiqomah (YIMI) rutin mengadakan tempat kajian Sunnah di Karawang (Cikampek, Jatisari dan sekitarnya), membahas aqidah, fiqih, dan adab di atas sunnah sesuai pemahaman salafus shalih.',
          },
          {
            question: 'Kapan jadwal kajian rutin YIMI Karawang?',
            answer:
              'Jadwal kajian rutin YIMI di Karawang diperbarui berkala dan dapat dilihat di halaman Program Kajian website ini.',
          },
          {
            question: 'Apakah kajian YIMI terbuka untuk umum?',
            answer:
              'Ya. Kajian yang diadakan YIMI di Karawang terbuka untuk umum, muslimin dan muslimat dipersilakan hadir sesuai jadwal yang diumumkan.',
          },
        ]}
      />
      <KajianProgramPage initialKajian={activeKajian} />
    </>
  );
}
