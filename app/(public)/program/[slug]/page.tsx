import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { constructMetadata } from '@/lib/seo';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import DynamicProgramContent, { type ProgramDetail } from './content';

export const revalidate = 60;

type Props = {
  params: Promise<{ slug: string }>;
};

async function getProgramBySlug(slug: string): Promise<ProgramDetail | null> {
  try {
    const { data, error } = await supabase
      .from('programs')
      .select('*')
      .eq('slug', slug)
      .eq('is_archived', false)
      .maybeSingle();

    if (!error && data) {
      return data as ProgramDetail;
    }
  } catch (err) {
    console.error(`Error fetching program by slug (${slug}):`, err);
  }
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const program = await getProgramBySlug(slug);

  if (!program) {
    return constructMetadata({
      title: 'Program Tidak Ditemukan',
      noIndex: true,
    });
  }

  return constructMetadata({
    title: program.judul,
    description:
      program.ringkasan ||
      program.deskripsi?.slice(0, 160) ||
      `Program ${program.judul} Yayasan Insan Muslim Istiqomah di Karawang & Cikampek.`,
    image: program.gambar || undefined,
    canonical: `/program/${program.slug}`,
  });
}

export default async function DynamicProgramPage({ params }: Props) {
  const { slug } = await params;
  const program = await getProgramBySlug(slug);

  if (!program) {
    notFound();
  }

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Beranda', item: '/' },
          { name: 'Program Kerja', item: '/program' },
          { name: program.judul, item: `/program/${program.slug}` },
        ]}
      />
      <DynamicProgramContent initialProgram={program} />
    </>
  );
}
