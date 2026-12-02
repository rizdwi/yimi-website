import { NextRequest, NextResponse } from 'next/server';
import sitemap from '@/app/sitemap';
import { getSiteUrl } from '@/lib/seo';
import { getAdminSessionFromRequest } from '@/lib/auth';

const INDEXNOW_KEY = 'b7a9f24c3d8146e5912854ef0291ba3d';
const HOST = new URL(getSiteUrl()).host;

/**
 * Endpoint pemicu submit batch URL ke IndexNow (Bing, Yandex, Naver).
 * Fail-closed: wajib memakai Bearer CRON_SECRET atau sesi admin terverifikasi.
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
  if (!isCronAuthorized) {
    const adminSession = await getAdminSessionFromRequest(req);
    if (!adminSession) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  try {
    const urls = await sitemap();
    const urlList = urls.map((u) => u.url);

    const payload = {
      host: HOST,
      key: INDEXNOW_KEY,
      keyLocation: `https://${HOST}/${INDEXNOW_KEY}.txt`,
      urlList,
    };

    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    const status = res.status;
    const ok = status >= 200 && status <= 204;

    return NextResponse.json({
      success: ok,
      status,
      submittedUrlsCount: urlList.length,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    console.error('Error submitting to IndexNow:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to submit IndexNow' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return GET(req);
}
