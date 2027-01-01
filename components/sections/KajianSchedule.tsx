'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Clock, MapPin, User, CalendarPlus, ArrowRight, AlertOctagon, ImageIcon, X, Calendar, MessageCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { downloadIcsFile } from '@/lib/ics';
import { KajianItem } from '@/lib/types';
import { saringKajianAktif, tanggalHariIniWIB } from '@/lib/kajian';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import siteData from '@/content/site.json';

// Client Component (modal flyer & unduh ICS butuh interaksi) — tapi datanya
// dari server (props halaman beranda, CMS via lib/home-data), bukan fetch
// client-side. Dulu fetch /api/kajian setelah load — jadwal muncul
// belakangan (SI & CLS) dan menambah blocking time. Fetch client-side hanya
// jadi cadangan bila props kosong (mis. fetch server gagal).
export function KajianSchedule({ kajian }: { kajian: unknown[] }) {
  const { whatsapp, alamat } = useSiteSettings();
  const initialList = saringKajianAktif(
    Array.isArray(kajian) ? (kajian as KajianItem[]) : []
  );
  const [kajianList, setKajianList] = useState<KajianItem[]>(initialList);
  const [activeFlyer, setActiveFlyer] = useState<{ url: string; tema: string } | null>(null);
  const todayStr = tanggalHariIniWIB();
  const activeWa = (whatsapp || siteData.kontak.whatsapp).replace(/[^0-9]/g, '');
  const waKajianUrl = `https://wa.me/${activeWa}?text=${encodeURIComponent(
    'Assalamu’alaikum warahmatullah. Saya ingin menanyakan jadwal kajian sunnah terdekat di Sekretariat YIMI.'
  )}`;

  useEffect(() => {
    if (!activeFlyer) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveFlyer(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeFlyer]);

  useEffect(() => {
    if (initialList.length > 0) return;
    async function fetchKajian() {
      try {
        const res = await fetch('/api/kajian');
        if (res.ok) {
          const data = await res.json();
          setKajianList(
            saringKajianAktif(Array.isArray(data.kajian) ? data.kajian : [])
          );
        }
      } catch (err) {
        console.error('Gagal memuat jadwal kajian live:', err);
      }
    }

    fetchKajian();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="py-20 md:py-24 bg-white relative">
      <div className="max-w-[1200px] w-full mx-auto px-5 md:px-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-yimi-green-700 mb-2">
              Majelis Ilmu Syar&apos;i
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-yimi-blue-800 tracking-tight">
              Jadwal Kajian Terdekat
            </h2>
          </div>
          <Link
            href="/program/kajian"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-yimi-blue-600 hover:text-yimi-blue-800 transition-colors"
          >
            <span>Lihat Semua Jadwal &amp; Kitab</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Horizontal Schedule Cards */}
        <div className="flex flex-col gap-4">
          {kajianList.length === 0 ? (
            <Card className="p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-yimi-blue-600/20 bg-yimi-blue-50/35">
              <div className="flex items-start gap-4 flex-1">
                <div className="w-16 md:w-20 py-3 rounded-2xl bg-yimi-blue-600 text-white flex flex-col items-center justify-center text-center shrink-0">
                  <Calendar className="w-5 h-5 mb-1 text-yimi-yellow-400" aria-hidden="true" />
                  <span className="text-[11px] font-extrabold uppercase tracking-wider">
                    Rutin
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="blue" className="text-[10px]">
                      Kajian Rutin Pekanan
                    </Badge>
                    <span className="text-xs text-neutral-600 font-medium">
                      Terbuka Gratis untuk Umum (Ikhwan &amp; Akhwat)
                    </span>
                  </div>
                  <h3 className="text-lg md:text-xl font-bold text-yimi-blue-800 leading-snug">
                    Kajian Ilmiah Aqidah &amp; Fiqih Ibadah — Setiap Ahad Pekan ke-2 &amp; ke-4
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs md:text-sm text-neutral-700">
                    <div className="flex items-center gap-1.5 font-semibold text-yimi-blue-800">
                      <User className="w-4 h-4 shrink-0 text-yimi-green-700" aria-hidden="true" />
                      <span>Ustadz Ahmad Tonarih Al-Atsary</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-neutral-500 shrink-0" aria-hidden="true" />
                      <span>Ba&apos;da Ashar (15.30 – 17.00 WIB)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-neutral-500 shrink-0" aria-hidden="true" />
                      <span>Sekretariat YIMI, {alamat || siteData.kontak.alamat}</span>
                    </div>
                  </div>
                  <p className="text-xs text-neutral-600">
                    Tema dan flyer edisi berikutnya akan diumumkan menjelang pelaksanaan. Hubungi pengurus untuk konfirmasi jadwal terbaru.
                  </p>
                </div>
              </div>
              <div className="w-full md:w-auto shrink-0">
                <Button
                  href={waKajianUrl}
                  variant="outline"
                  size="sm"
                  className="w-full md:w-auto flex items-center justify-center gap-1.5 text-xs"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Konfirmasi via WA</span>
                </Button>
              </div>
            </Card>
          ) : (
          kajianList.slice(0, 4).map((item) => {
            const isToday = item.tanggal === todayStr;
            const isBatal = item.status === 'batal';

            return (
              <Card
                key={item.id}
                hoverEffect
                className={`p-5 md:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 group transition-colors duration-200 ${
                  isBatal
                    ? 'border-rose-200/90 bg-rose-50/20'
                    : 'border-neutral-200/80 hover:border-yimi-blue-600/30'
                }`}
              >
                {/* Left: Date Block */}
                <div className="flex items-center gap-4 shrink-0">
                  <div
                    className={`w-20 md:w-24 py-3 rounded-2xl flex flex-col items-center justify-center text-center transition-colors duration-300 ${
                      isBatal
                        ? 'bg-rose-100/70 text-rose-800'
                        : 'bg-yimi-blue-50 group-hover:bg-yimi-blue-600'
                    }`}
                  >
                    <span
                      className={`text-xs font-bold uppercase tracking-wider transition-colors ${
                        isBatal
                          ? 'text-rose-700'
                          : 'text-yimi-blue-600 group-hover:text-blue-100'
                      }`}
                    >
                      {item.hari}
                    </span>
                    <span
                      className={`text-2xl md:text-3xl font-extrabold font-mono leading-none my-1 transition-colors ${
                        isBatal
                          ? 'text-rose-900'
                          : 'text-yimi-blue-800 group-hover:text-white'
                      }`}
                    >
                      {item.tanggal ? new Date(item.tanggal).getDate() : '-'}
                    </span>
                    <span
                      className={`text-[11px] font-semibold transition-colors ${
                        isBatal
                          ? 'text-rose-600'
                          : 'text-neutral-500 group-hover:text-blue-200'
                      }`}
                    >
                      {item.tanggal
                        ? new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(
                            new Date(item.tanggal)
                          )
                        : ''}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1 md:hidden">
                    {isBatal ? (
                      <Badge variant="red" className="w-fit text-[10px] font-bold">
                        Batal
                      </Badge>
                    ) : isToday ? (
                      <Badge variant="green" className="w-fit">
                        Hari Ini
                      </Badge>
                    ) : null}
                    <Badge variant="blue" className="w-fit text-[10px]">
                      {item.kategori}
                    </Badge>
                  </div>
                </div>

                {/* Middle: Details */}
                <div className="flex-1 flex flex-col gap-2">
                  <div className="hidden md:flex items-center gap-2">
                    {isBatal ? (
                      <Badge variant="red" className="font-bold tracking-wider">
                        Kajian Dibatalkan
                      </Badge>
                    ) : isToday ? (
                      <Badge variant="green">Hari Ini</Badge>
                    ) : null}
                    <Badge variant="blue" className="text-[10px]">
                      {item.kategori}
                    </Badge>
                    <span className="text-xs text-neutral-500 font-medium">
                      {item.sifat}
                    </span>
                  </div>

                  <h3
                    className={`text-lg md:text-xl font-bold transition-colors leading-snug ${
                      isBatal
                        ? 'text-neutral-500 line-through decoration-rose-500/80'
                        : 'text-yimi-blue-800 group-hover:text-yimi-blue-600'
                    }`}
                  >
                    {item.tema}
                  </h3>

                  {isBatal && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold w-fit">
                      <AlertOctagon className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                      <span>
                        Pemberitahuan: Kajian dibatalkan
                        {item.alasan_batal ? ` (${item.alasan_batal})` : ''}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs md:text-sm text-neutral-600">
                    <div
                      className={`flex items-center gap-1.5 font-semibold ${
                        isBatal ? 'text-neutral-500' : 'text-yimi-blue-800'
                      }`}
                    >
                      <User
                        className={`w-4 h-4 shrink-0 ${
                          isBatal ? 'text-neutral-400' : 'text-yimi-green-700'
                        }`}
                      />
                      <span>{item.pemateri}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-neutral-400 shrink-0" />
                      <span>{item.waktu}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-neutral-400 shrink-0" />
                      <span className="line-clamp-1">{item.tempat}</span>
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="w-full md:w-auto flex flex-wrap items-center justify-end gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-neutral-100">
                  {(item.flyer_url || item.gambar) && (
                    <button
                      type="button"
                      onClick={() => setActiveFlyer({ url: item.flyer_url || item.gambar || '', tema: item.tema })}
                      className="px-3 py-2 rounded-xl bg-yimi-blue-50 hover:bg-yimi-blue-100 text-yimi-blue-800 text-xs font-bold border border-yimi-blue-200/80 transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                      title="Lihat Flyer / Poster Kajian"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-yimi-blue-600" />
                      <span>Flyer</span>
                    </button>
                  )}

                  {isBatal ? (
                    <button
                      disabled
                      type="button"
                      className="w-full md:w-auto px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-semibold flex items-center justify-center gap-1.5 opacity-80 cursor-not-allowed"
                    >
                      <AlertOctagon className="w-4 h-4" />
                      <span>Kajian Batal</span>
                    </button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => downloadIcsFile(item)}
                      className="w-full md:w-auto flex items-center justify-center gap-1.5 text-xs"
                      title="Simpan ke Google / Apple Calendar (.ics)"
                    >
                      <CalendarPlus className="w-4 h-4" />
                      <span>+ Kalender</span>
                    </Button>
                  )}
                </div>
              </Card>
            );
          }))}
        </div>

        {/* Modal Lightbox Flyer Kajian */}
        {activeFlyer && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Flyer ${activeFlyer.tema}`}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs"
            onClick={() => setActiveFlyer(null)}
          >
            <div
              className="relative max-w-lg w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-neutral-200 animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-3.5 border-b border-neutral-100 bg-white">
                <span className="text-xs font-bold text-neutral-800 line-clamp-1">
                  Flyer: {activeFlyer.tema}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveFlyer(null)}
                  aria-label="Tutup flyer kajian"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-neutral-100 text-neutral-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yimi-green-500"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="relative w-full aspect-3/4 max-h-[75vh] bg-neutral-950">
                <Image
                  src={activeFlyer.url}
                  alt={activeFlyer.tema}
                  fill
                  sizes="(max-width: 768px) 100vw, 600px"
                  className="object-contain"
                />
              </div>
              <div className="p-3 bg-neutral-50 border-t border-neutral-100 flex items-center justify-between">
                <a
                  href={activeFlyer.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-yimi-blue-700 hover:underline font-semibold"
                >
                  Buka Gambar Asli
                </a>
                <button
                  type="button"
                  onClick={() => setActiveFlyer(null)}
                  className="px-3.5 py-1.5 bg-neutral-200 hover:bg-neutral-300 text-neutral-800 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
