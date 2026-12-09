'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Script from 'next/script';

type TurnstileWidgetId = string;

type TurnstileRenderOptions = {
  sitekey: string;
  action: string;
  theme?: 'light' | 'dark' | 'auto';
  callback: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
  remove: (widgetId: TurnstileWidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

type TurnstileWidgetProps = {
  action: string;
  resetTrigger: number;
  onTokenChange: (token: string) => void;
};

export const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || '';

export function TurnstileWidget({
  action,
  resetTrigger,
  onTokenChange,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const prevResetTriggerRef = useRef(resetTrigger);
  const [statusMsg, setStatusMsg] = useState<string>('');

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  const renderWidget = useCallback(() => {
    if (
      !TURNSTILE_SITE_KEY ||
      !containerRef.current ||
      widgetIdRef.current !== null ||
      !window.turnstile
    ) {
      return;
    }

    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: TURNSTILE_SITE_KEY,
      action,
      theme: 'light',
      callback: (token: string) => {
        setStatusMsg('');
        onTokenChangeRef.current(token);
      },
      'expired-callback': () => {
        onTokenChangeRef.current('');
        setStatusMsg('Verifikasi keamanan kedaluwarsa, silakan ulangi.');
      },
      'error-callback': () => {
        onTokenChangeRef.current('');
        setStatusMsg('Verifikasi keamanan gagal dimuat. Muat ulang halaman bila perlu.');
      },
    });
  }, [action]);

  // Jika script Turnstile sudah dimuat sebelumnya (mis. saat modal dibuka ulang),
  // render widget segera pada mount.
  useEffect(() => {
    if (typeof window !== 'undefined' && window.turnstile) {
      renderWidget();
    }
    return () => {
      if (widgetIdRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Abaikan bila container sudah dilepas
        }
        widgetIdRef.current = null;
      }
    };
  }, [renderWidget]);

  // Token Turnstile bersifat sekali pakai: reset hanya saat resetTrigger bertambah.
  useEffect(() => {
    if (resetTrigger === prevResetTriggerRef.current) return;
    prevResetTriggerRef.current = resetTrigger;
    if (widgetIdRef.current !== null && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Abaikan
      }
    }
    onTokenChangeRef.current('');
  }, [resetTrigger]);

  if (!TURNSTILE_SITE_KEY) {
    return null;
  }

  return (
    <div className="space-y-1.5">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div ref={containerRef} className="min-h-[65px]" />
      {statusMsg && (
        <p role="status" aria-live="polite" className="text-[11px] text-amber-700">
          {statusMsg}
        </p>
      )}
    </div>
  );
}
