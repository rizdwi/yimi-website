import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { WhatsAppFloating } from '@/components/layout/WhatsAppFloating';
import { VisitorTracker } from '@/components/analytics/VisitorTracker';
import { SiteSettingsProvider } from '@/context/SiteSettingsContext';
import {
  PUBLIC_SITE_SETTINGS_SELECT,
  sanitizePublicSosmed,
  supabase,
} from '@/lib/supabase';
import { SiteSettings } from '@/lib/types';
import { getSiteUrl } from '@/lib/seo';
import siteData from '@/content/site.json';

// ISR 60 dtk: HTML di-cache di edge agar TTFB cepat. Cache dijaga tetap
// hangat oleh warmer cron `yimi-warm` (tiap 5 mnt, seperti MajelisKu) —
// jadi 60 dtk cukup dan perubahan CMS tampil dalam hitungan menit, tanpa
// perlu menaikkan revalidate ke 1 jam.
export const revalidate = 60;

const baseUrl = getSiteUrl();

const alamatYayasan = {
  '@type': 'PostalAddress',
  streetAddress:
    'Perum Bumi Cikampek Baru Blok B3 No. 10, RT 002/RW 007, Desa Balonggandu, Kecamatan Jatisari',
  addressLocality: 'Karawang',
  addressRegion: 'Jawa Barat',
  postalCode: '41373',
  addressCountry: 'ID',
};

// Koordinat pin Google Maps resmi (Plus Code JG76+25 Balonggandu).
const geoYayasan = {
  '@type': 'GeoCoordinates',
  latitude: -6.3874379,
  longitude: 107.510405,
};

const mapsUrl = 'https://maps.google.com/maps?q=-6.3874379,107.510405';

function buildVerifiedSameAs(
  sosmed?: Partial<Record<'instagram' | 'facebook' | 'telegram' | 'youtube', string>> | null
): string[] {
  const candidates = [
    sosmed?.instagram,
    sosmed?.facebook,
    sosmed?.telegram,
    sosmed?.youtube,
    siteData.sosmed.instagram,
  ];
  const valid = new Set<string>();
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '-' || !/^https:\/\/[^\s]+$/i.test(trimmed)) continue;
    valid.add(trimmed);
  }
  return Array.from(valid);
}

// Entitas organisasi untuk halaman publik (schema WebSite dipasang khusus
// di homepage app/(public)/page.tsx sesuai panduan Google Site Names).
function buildOrganizationJsonLd(settings: Partial<SiteSettings> | null) {
  const sameAs = buildVerifiedSameAs(settings?.sosmed);
  const phone = (settings?.whatsapp || siteData.kontak.whatsapp).replace(/[^+\d]/g, '');
  const email = settings?.email || siteData.kontak.email;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['NGO', 'Place', 'LocalBusiness'],
        '@id': `${baseUrl}/#yayasan`,
        name: settings?.nama_lengkap || siteData.namaLengkap,
        alternateName: settings?.singkatan || siteData.singkatan,
        url: `${baseUrl}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/icon.png`,
          width: 512,
          height: 512,
        },
        image: `${baseUrl}/images/og-default.jpg`,
        slogan: settings?.tagline || siteData.tagline,
        description: siteData.deskripsi,
        email,
        telephone: phone,
        priceRange: 'Infaq / Sukarela',
        currenciesAccepted: 'IDR',
        paymentAccepted: 'Bank Transfer',
        openingHoursSpecification: [
          {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
            opens: '08:00',
            closes: '17:00',
          },
        ],
        address: alamatYayasan,
        geo: geoYayasan,
        hasMap: mapsUrl,
        areaServed: [
          { '@type': 'City', name: 'Cikampek' },
          { '@type': 'City', name: 'Karawang' },
          { '@type': 'City', name: 'Jatisari' },
          { '@type': 'City', name: 'Cilamaya' },
          { '@type': 'AdministrativeArea', name: 'Jawa Barat' },
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          telephone: phone,
          contactType: 'customer service',
          areaServed: 'ID',
          availableLanguage: ['Indonesian', 'Arabic'],
        },
        ...(sameAs.length > 0 ? { sameAs } : {}),
      },
      {
        '@type': 'EducationalOrganization',
        '@id': `${baseUrl}/program/tk-paud#sekolah`,
        name: 'TK Islam Insan Muslim Istiqomah',
        url: `${baseUrl}/program/tk-paud`,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/icon.png`,
          width: 512,
          height: 512,
        },
        image: `${baseUrl}/images/banners/tk-paud.webp`,
        description:
          'TK Islam di Cikampek, Karawang: pendidikan anak usia dini dengan kurikulum tauhid, hafalan Al-Quran, dan adab islami.',
        parentOrganization: { '@id': `${baseUrl}/#yayasan` },
        address: alamatYayasan,
        geo: geoYayasan,
        hasMap: mapsUrl,
        areaServed: [
          { '@type': 'City', name: 'Cikampek' },
          { '@type': 'City', name: 'Karawang' },
          { '@type': 'City', name: 'Jatisari' },
          { '@type': 'City', name: 'Cilamaya' },
        ],
      },
    ],
  };
}

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let initialSettings: Partial<SiteSettings> | null = null;
  try {
    const { data } = await supabase
      .from('site_settings')
      .select(PUBLIC_SITE_SETTINGS_SELECT)
      .limit(1)
      .maybeSingle();
    if (data) {
      // CMS lama masih menyimpan logo SVG versi lama; arahkan ke logo resmi terbaru.
      const fixLogo = (v: string | null | undefined) =>
        v === '/logo/logo-yimi.svg' ? '/logo/logo-yimi.webp' : (v ?? undefined);
      initialSettings = {
        ...data,
        logo_yayasan: fixLogo(data.logo_yayasan),
        foto_yayasan: fixLogo(data.foto_yayasan),
        sosmed: sanitizePublicSosmed(data.sosmed),
      };
    }
  } catch (err) {
    console.error('Failed to load initial site settings:', err);
  }

  const organizationJsonLd = buildOrganizationJsonLd(initialSettings);

  // URL logo untuk preload: SAMA PERSIS dengan logika logoUrl di
  // SiteSettingsContext (logo_yayasan -> foto_yayasan -> SVG fallback).
  // URL preload harus identik dengan src <img> hero agar browser memakai
  // satu unduhan yang sama, bukan dua kali. Preload di head membuat browser
  // mulai mengunduh logo (elemen LCP) sebelum parser HTML sampai ke hero —
  // perbaikan audit "Penemuan permintaan LCP" PageSpeed 27 Okt 2026
  // (LCP 4,9 dtk, tanpa preload logo). React 19 menaikkan <link> ini ke
  // <head> dokumen.
  const rawLogoUrl =
    initialSettings?.logo_yayasan ||
    initialSettings?.foto_yayasan ||
    '/logo/logo-yimi.webp';
  // CMS lama masih menyimpan logo SVG versi lama; arahkan ke logo resmi terbaru.
  const logoUrl = rawLogoUrl === '/logo/logo-yimi.svg' ? '/logo/logo-yimi.webp' : rawLogoUrl;

  return (
    <>
      <link rel="preload" as="image" href={logoUrl} fetchPriority="high" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <SiteSettingsProvider initialSettings={initialSettings}>
        <VisitorTracker />
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
        <WhatsAppFloating />
      </SiteSettingsProvider>
    </>
  );
}
