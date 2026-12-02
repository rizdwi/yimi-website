import type { Metadata } from 'next';
import { constructMetadata, getSiteUrl } from '@/lib/seo';
import BeritaPage from './content';
import { getAllNews } from '@/lib/news';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';

// ISR 60 dtk: HTML di-cache di edge Vercel agar TTFB cepat,
// Googlebot langsung menerima konten lengkap (bukan HTML kosong).
export const revalidate = 60;

export const metadata: Metadata = constructMetadata({
  title: 'Warta & Artikel Dakwah',
  description:
    'Warta kegiatan, jadwal dakwah, dokumentasi santri TK Islam, dan artikel ilmiah bermanhaj Salafus Shalih dari Yayasan YIMI Karawang & Cikampek.',
  image: '/images/banners/berita.webp',
  canonical: '/berita',
});

export default async function Page() {
  const news = await getAllNews();

  const baseUrl = getSiteUrl();
  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Warta & Artikel Dakwah Yayasan YIMI Karawang',
    url: `${baseUrl}/berita`,
    description:
      'Kumpulan artikel ilmiah Islam, dokumentasi kegiatan santri TK, dan perkembangan dakwah Yayasan Insan Muslim Istiqomah di Karawang.',
    hasPart: news.slice(0, 10).map((item) => ({
      '@type': 'NewsArticle',
      headline: item.judul,
      url: `${baseUrl}/berita/${item.slug}`,
      datePublished: item.tanggal,
    })),
  };

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Beranda', item: '/' },
          { name: 'Warta & Artikel', item: '/berita' },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      <BeritaPage initialNews={news} />
    </>
  );
}
