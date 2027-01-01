'use client';

import React, { useEffect, useRef, useState } from 'react';

type CountUpProps = {
  end: number;
  duration?: number; // ms
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
};

export function CountUp({
  end,
  duration = 1500,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
}: CountUpProps) {
  // Mulai dari nilai asli `end` agar SSR & tampilan sebelum scroll tidak
  // menampilkan Rp 0 yang bertentangan dengan persentase progres.
  const [current, setCurrent] = useState(end);
  const containerRef = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);
  const prevEnd = useRef(end);

  useEffect(() => {
    if (prevEnd.current !== end) {
      prevEnd.current = end;
      hasAnimated.current = false;
      setCurrent(end);
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || end <= 0) {
      setCurrent(end);
      return;
    }

    let rafId: number | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          const startVal = Math.round(end * 0.25);
          const animDuration = Math.min(duration, 1000);
          const startTime = performance.now();

          const update = (now: number) => {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / animDuration, 1);
            // Ease out cubic
            const easedProgress = 1 - Math.pow(1 - progress, 3);
            const nextVal = startVal + easedProgress * (end - startVal);

            setCurrent(nextVal);

            if (progress < 1) {
              rafId = requestAnimationFrame(update);
            } else {
              setCurrent(end);
            }
          };

          rafId = requestAnimationFrame(update);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [end, duration]);

  const formatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(current);

  return (
    <span ref={containerRef} className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
