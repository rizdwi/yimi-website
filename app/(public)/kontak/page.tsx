import type { Metadata } from 'next';
import { constructMetadata } from '@/lib/seo';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import KontakPage from './content';

// Metadata unik per halaman (wajib: satu title & description unik, canonical).
export const metadata: Metadata = constructMetadata({
  title: 'Hubungi Kami: Sekretariat & Kontak',
  description:
    'Hubungi Sekretariat Yayasan YIMI di Perum Bumi Cikampek Baru, Jatisari, Karawang: WhatsApp, email, peta lokasi, dan formulir pesan resmi.',
  image: '/images/banners/kontak.webp',
  canonical: '/kontak',
});

export default function Page() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Beranda', item: '/' },
          { name: 'Hubungi Kami', item: '/kontak' },
        ]}
      />
      <KontakPage />
    </>
  );
}
