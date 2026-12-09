import type { NextConfig } from 'next';

const PUBLIC_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://static.cloudflareinsights.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.supabase.co https://www.google-analytics.com https://cloudflareinsights.com https://challenges.cloudflare.com",
  "frame-src https://maps.google.com https://www.google.com https://challenges.cloudflare.com",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2592000,
    deviceSizes: [360, 480, 640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'fopqfjqztvmktzvahjrh.supabase.co',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'yimi.my.id',
      },
      {
        protocol: 'https',
        hostname: 'www.yimi.my.id',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/berita/m',
        destination:
          '/berita/mencari-tempat-kajian-sunnah-karawang-pahami-keutamaannya',
        permanent: true,
      },
      {
        source: '/berita/y',
        destination:
          '/berita/yayasan-islam-karawang-berdakwah-dan-mendidik-sesuai-sunnah-di-tengah-umat',
        permanent: true,
      },
      {
        source: '/images/berita/cooking-class-jasuke.jpg',
        destination: '/images/berita/cooking-class-jasuke.webp',
        permanent: true,
      },
      {
        source: '/images/banners/:slug([a-z0-9-]+).jpg',
        destination: '/images/banners/:slug.webp',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(images|logo|patterns|icons|favicon.ico|icon.png|apple-icon.png)/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value: PUBLIC_CSP,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
