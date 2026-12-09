// Verifikasi server-side Cloudflare Turnstile (canonical Siteverify).
// Wajib cek: success === true, action cocok dengan surface, dan hostname ada di
// daftar TURNSTILE_HOSTNAMES (production tidak boleh menyertakan localhost).

export type TurnstileVerifyResult = {
  ok: boolean;
  reason?: string;
};

type SiteverifyResponse = {
  success?: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
};

export function parseAllowedHostnames(raw?: string): Set<string> {
  return new Set(
    (raw ?? '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isTurnstileConfigured(): boolean {
  return Boolean(
    process.env.TURNSTILE_SECRET?.trim() &&
      parseAllowedHostnames(process.env.TURNSTILE_HOSTNAMES).size > 0
  );
}

export async function verifyTurnstileToken({
  token,
  expectedAction,
  remoteip,
  fetchImpl = fetch,
}: {
  token: unknown;
  expectedAction: string;
  remoteip?: string;
  fetchImpl?: typeof fetch;
}): Promise<TurnstileVerifyResult> {
  const secret = process.env.TURNSTILE_SECRET?.trim();
  const expectedHostnames = parseAllowedHostnames(process.env.TURNSTILE_HOSTNAMES);

  if (!secret || expectedHostnames.size === 0) {
    return { ok: false, reason: 'turnstile_not_configured' };
  }

  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) {
    return { ok: false, reason: 'missing_or_invalid_token' };
  }

  let result: SiteverifyResponse;
  try {
    const body = new URLSearchParams({
      secret,
      response: token,
      ...(remoteip && remoteip !== 'unknown' ? { remoteip } : {}),
    });

    const response = await fetchImpl(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        signal: AbortSignal.timeout(10_000),
        body,
      }
    );

    if (!response.ok) {
      return { ok: false, reason: `siteverify_http_${response.status}` };
    }

    result = (await response.json()) as SiteverifyResponse;
  } catch {
    return { ok: false, reason: 'siteverify_network_error' };
  }

  const normalizedHost =
    typeof result.hostname === 'string' ? result.hostname.trim().toLowerCase() : '';

  if (
    result.success !== true ||
    result.action !== expectedAction ||
    !expectedHostnames.has(normalizedHost)
  ) {
    return {
      ok: false,
      reason: result['error-codes']?.join(',') || 'verification_mismatch',
    };
  }

  return { ok: true };
}
