/**
 * Thin SailPoint ISC client.
 *
 * Does two things for now: OAuth2 client-credentials token minting with a
 * tiny in-memory cache, and a connection probe that proves auth works end to
 * end. The generic `fetchJson` helper is exposed so future features (search,
 * transforms, accounts) don't need to re-implement the auth dance.
 *
 * The cache is process-global on purpose — Next.js route handlers run in the
 * same Node process, so repeated requests from the same user reuse the same
 * token until it expires. A 30s safety margin avoids the race where a token
 * expires mid-request. Keyed by `${baseUrl}:${clientId}` so multi-tenant
 * setups don't cross-contaminate.
 */

export interface ISCClientConfig {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
}

export type TestConnectionResult =
  | { ok: true }
  | { ok: false; status: number; message: string };

interface CachedToken {
  token: string;
  expiresAt: number; // epoch ms
}

const tokenCache = new Map<string, CachedToken>();
const SAFETY_MARGIN_MS = 30_000;

function normalizeBaseUrl(u: string): string {
  return u.replace(/\/+$/, "");
}

export class ISCClient {
  private readonly baseUrl: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly cacheKey: string;

  constructor(config: ISCClientConfig) {
    if (!config.baseUrl) throw new Error("ISCClient: baseUrl is required");
    if (!config.clientId) throw new Error("ISCClient: clientId is required");
    if (!config.clientSecret) throw new Error("ISCClient: clientSecret is required");
    this.baseUrl = normalizeBaseUrl(config.baseUrl);
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.cacheKey = `${this.baseUrl}:${this.clientId}`;
  }

  private async getAccessToken(): Promise<string> {
    const cached = tokenCache.get(this.cacheKey);
    if (cached && cached.expiresAt - SAFETY_MARGIN_MS > Date.now()) {
      return cached.token;
    }
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: this.clientId,
      client_secret: this.clientSecret,
    });
    const res = await fetch(`${this.baseUrl}/oauth/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      const err = new Error(`OAuth token request failed: ${res.status} ${detail.slice(0, 200)}`);
      (err as Error & { status?: number }).status = res.status;
      throw err;
    }
    const json = (await res.json()) as {
      access_token: string;
      token_type: string;
      expires_in: number;
    };
    const expiresAt = Date.now() + json.expires_in * 1000;
    tokenCache.set(this.cacheKey, { token: json.access_token, expiresAt });
    return json.access_token;
  }

  /**
   * Generic authenticated fetch helper for future features. Returns the raw
   * Response — callers decide whether to parse JSON, stream, or bail. Adds
   * the bearer token transparently; if token minting fails, the error is
   * re-thrown so the caller can distinguish auth failures from business ones.
   */
  async fetch(path: string, init: RequestInit = {}): Promise<Response> {
    const token = await this.getAccessToken();
    const url = path.startsWith("http") ? path : `${this.baseUrl}${path}`;
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${token}`);
    if (!headers.has("accept")) headers.set("accept", "application/json");
    return fetch(url, { ...init, headers });
  }

  async fetchJson<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetch(path, init);
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      const err = new Error(`ISC ${init.method ?? "GET"} ${path} failed: ${res.status} ${detail.slice(0, 200)}`);
      (err as Error & { status?: number }).status = res.status;
      throw err;
    }
    return (await res.json()) as T;
  }

  /**
   * Hits `GET /beta/tenant`, the cheapest ISC endpoint that requires a valid
   * token and returns tenant metadata. A 200 proves client-credentials auth
   * is wired correctly and the PAT has at least the default scope.
   */
  async testConnection(): Promise<TestConnectionResult> {
    try {
      const res = await this.fetch("/beta/tenant", { method: "GET" });
      if (res.ok) {
        return { ok: true };
      }
      if (res.status === 401 || res.status === 403) {
        return { ok: false, status: res.status, message: "Authentication failed" };
      }
      const detail = await res.text().catch(() => "");
      return {
        ok: false,
        status: res.status,
        message: `Unexpected response: ${res.status} ${detail.slice(0, 120)}`.trim(),
      };
    } catch (err) {
      const e = err as Error & { status?: number };
      if (typeof e.status === "number") {
        if (e.status === 401 || e.status === 403) {
          return { ok: false, status: e.status, message: "Authentication failed" };
        }
        return { ok: false, status: e.status, message: e.message };
      }
      return { ok: false, status: 0, message: e.message ?? "Network error" };
    }
  }
}
