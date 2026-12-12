import type { SupabaseClient } from '@supabase/supabase-js';

// Signed URLs live 24h and are reused until less than 2h of validity remain,
// so the same file keeps the same URL (and stays in the browser cache) for ~22h.
// A fresh URL on every request would make browsers download the file again
// each time, which is what burns Supabase storage egress.
const SIGNED_URL_TTL_SECONDS = 24 * 60 * 60;
const SIGNED_URL_MIN_REMAINING_MS = 2 * 60 * 60 * 1000;

/**
 * In-memory cache of signed URLs for one bucket. Keep one instance per
 * (singleton) service: the cache lives as long as the API process.
 */
export class SignedUrlCache {
  private readonly entries = new Map<
    string,
    { url: string; expiresAt: number }
  >();

  constructor(private readonly bucket: string) {}

  async get(client: SupabaseClient, path: string): Promise<string> {
    const now = Date.now();
    const cached = this.entries.get(path);
    if (cached && cached.expiresAt - now > SIGNED_URL_MIN_REMAINING_MS) {
      return cached.url;
    }

    const { data } = await client.storage
      .from(this.bucket)
      .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
    const url = data?.signedUrl ?? '';
    if (!url) return '';

    this.prune(now);
    this.entries.set(path, {
      url,
      expiresAt: now + SIGNED_URL_TTL_SECONDS * 1000,
    });
    return url;
  }

  private prune(now: number): void {
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt - now <= SIGNED_URL_MIN_REMAINING_MS) {
        this.entries.delete(key);
      }
    }
  }
}
