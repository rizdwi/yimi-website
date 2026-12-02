import type { Metadata } from 'next';
import { constructMetadata } from '@/lib/seo';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import DonasiPage from './content';

// Metadata unik per halaman (wajib: satu title & description unik, canonical).
export const metadata: Metadata = constructMetadata({
  title: 'Donasi, Infaq & Wakaf Resmi',
  description:
    'Salurkan donasi, infaq, dan wakaf resmi Yayasan YIMI Karawang melalui Bank BSI 7182045556 lengkap dengan konfirmasi online dan kuitansi digital.',
  image: '/images/banners/donasi.webp',
  canonical: '/donasi',
});

export default function Page() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Beranda', item: '/' },
          { name: 'Donasi & Infaq', item: '/donasi' },
        ]}
      />
      <DonasiPage />
    </>
  );
}
