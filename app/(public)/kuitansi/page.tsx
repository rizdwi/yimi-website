import type { Metadata } from 'next';
import { constructMetadata } from '@/lib/seo';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import KuitansiContent from './content';

export const metadata: Metadata = constructMetadata({
  title: 'Kuitansi Digital & Sertifikat Wakaf',
  description:
    'Cek keaslian dan cetak tanda terima kuitansi donasi serta e-sertifikat wakaf resmi Yayasan Insan Muslim Istiqomah (YIMI).',
  image: '/images/banners/donasi.webp',
  canonical: '/kuitansi',
});

export default function KuitansiPage() {
  return (
    <div className="min-h-screen bg-neutral-100/70 pt-24 pb-16 print:min-h-0 print:bg-white print:p-0">
      <BreadcrumbJsonLd
        items={[
          { name: 'Beranda', item: '/' },
          { name: 'Donasi & Infaq', item: '/donasi' },
          { name: 'Kuitansi & Sertifikat Wakaf', item: '/kuitansi' },
        ]}
      />
      <div className="max-w-2xl mx-auto px-4 mb-5 print:hidden">
        <h1 className="text-xl sm:text-2xl font-extrabold text-yimi-blue-800 tracking-tight">
          Verifikasi Kuitansi Donasi &amp; Sertifikat Wakaf
        </h1>
        <p className="text-xs sm:text-sm text-neutral-600 mt-1">
          Cek keaslian bukti tanda terima infaq dan sertifikat wakaf resmi Yayasan Insan Muslim Istiqomah.
        </p>
      </div>
      <KuitansiContent />
    </div>
  );
}
