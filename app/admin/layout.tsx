import type { Metadata } from 'next';
import React from 'react';
import { AdminLayoutShell } from '@/components/admin/AdminLayoutShell';

export const metadata: Metadata = {
  title: 'YIMI CMS — Panel Admin Pengelola',
  description: 'Panel Pengelolaan Konten Website Yayasan Insan Muslim Istiqomah',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminLayoutShell>{children}</AdminLayoutShell>;
}
