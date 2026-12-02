import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { checkApiRateLimit, getClientIp, isMaliciousBot } from './lib/security';

// Header keamanan untuk semua respons admin & API (lapisan pertahanan XSS, clickjacking, dll.)
const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://*.supabase.co",
    "frame-src https://maps.google.com https://www.google.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '),
};

function applySecurityHeaders(response: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

async function hasValidAdminSession(token?: string): Promise<boolean> {
  if (!token) return false;
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret || secret.length < 32) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(secret));
    return true;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ---- Proteksi API: rate limit + blokir bot jahat (anti DDoS / scraping) ----
  if (pathname.startsWith('/api/')) {
    const userAgent = request.headers.get('user-agent');
    if (isMaliciousBot(userAgent)) {
      return applySecurityHeaders(new NextResponse('Forbidden', { status: 403 }));
    }

    const ip = getClientIp(request);
    // ponytail: in-memory sliding window resets per serverless instance;
    // pair with Cloudflare WAF / Vercel Firewall rate limit for global enforcement.
    const { allowed, retryAfterSec } = checkApiRateLimit(
      `api:${ip}`,
      25,
      60_000
    );
    if (!allowed) {
      return applySecurityHeaders(
        NextResponse.json(
          { error: 'Terlalu banyak permintaan. Coba lagi beberapa saat.' },
          {
            status: 429,
            headers: { 'Retry-After': String(retryAfterSec || 60) },
          }
        )
      );
    }
  }

  // ---- Proteksi halaman admin dengan verifikasi signature JWT penuh ----
  if (pathname.startsWith('/admin')) {
    const rawCookie = request.cookies.get('yimi_admin_session')?.value;
    const isValid = await hasValidAdminSession(rawCookie);

    if (pathname === '/admin/login') {
      if (isValid) {
        return applySecurityHeaders(
          NextResponse.redirect(new URL('/admin', request.url))
        );
      }
      const res = applySecurityHeaders(NextResponse.next());
      if (rawCookie) {
        res.cookies.delete('yimi_admin_session');
      }
      return res;
    }

    if (!isValid) {
      const loginUrl = new URL('/admin/login', request.url);
      const res = applySecurityHeaders(NextResponse.redirect(loginUrl));
      if (rawCookie) {
        res.cookies.delete('yimi_admin_session');
      }
      return res;
    }
  }

  return applySecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: ['/admin/:path*', '/api/:path*'],
};
