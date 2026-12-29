import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOSTS = [
  "owrcovcrpy.gpcdn.net",
  "byphdgllyk.gpcdn.net",
  "tvsen7.aynaott.com",
  "tvsen6.aynaott.com",
  "tvsen5.aynaott.com",
  "198.195.239.50",
  "27.124.71.27",
  "210.4.72.204",
  "ekusheyserver.com",
  "gpcdn.net",
  "aynaott.com",
  "ncare.live",
  "youtube-nocookie.com",
  "bozztv.com",
  "app.ncare.live",
  "cdn-4.pishow.tv",
  "a-cdn.klowdtv.com",
  "edge2.roarzone.net",
  "amagi.tv",
  "226503.xyz",
  "pishow.tv",
  "vods2.aynaott.com",
  "wurl.com",
  "cloudfront.net",
];

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Range",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Content-Type",
};

function parseAndValidateUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    const allowed = ALLOWED_HOSTS.some(
      (h) => hostname === h || hostname.endsWith(`.${h}`),
    );
    return allowed ? parsed : null;
  } catch {
    return null;
  }
}

function resolveUrl(url: string, base: string): string {
  try {
    return new URL(url, base).toString();
  } catch {
    return url;
  }
}

function rewriteM3U8(line: string, baseUrl: string): string {
  const trimmed = line.replace(/\r$/, "").trim();

  if (!trimmed) return "";

  // Rewrite embedded URIs inside tags (#EXT-X-KEY, #EXT-X-MAP, #EXT-X-MEDIA, etc.)
  if (trimmed.includes('URI="')) {
    return trimmed.replace(/URI="([^"]+)"/g, (_, uri: string) => {
      const abs = resolveUrl(uri, baseUrl);
      return `URI="/api/stream?url=${encodeURIComponent(abs)}"`;
    });
  }

  // Keep comments/tags as-is
  if (trimmed.startsWith("#")) return trimmed;

  // Rewrite media playlist / segment URL
  const abs = resolveUrl(trimmed, baseUrl);
  return `/api/stream?url=${encodeURIComponent(abs)}`;
}

export async function GET(req: NextRequest) {
  // searchParams.get() already decodes once; avoid double-decoding URLs with tokens/spaces
  const rawUrl = req.nextUrl.searchParams.get("url");

  if (!rawUrl) {
    return NextResponse.json(
      { error: "Missing url parameter" },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const parsedUrl = parseAndValidateUrl(rawUrl);
  if (!parsedUrl) {
    return NextResponse.json(
      { error: "Invalid or disallowed stream host" },
      { status: 403, headers: CORS_HEADERS },
    );
  }

  const targetUrl = parsedUrl.toString();
  const isLikelyManifest =
    parsedUrl.pathname.toLowerCase().endsWith(".m3u8") ||
    targetUrl.toLowerCase().includes(".m3u8");

  const controller = new AbortController();
  const timeoutMs = isLikelyManifest ? 12_000 : 18_000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const requestHeaders: Record<string, string> = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Referer: parsedUrl.origin + "/",
      Origin: parsedUrl.origin,
      Accept: "*/*",
    };

    // Forward Range requests for smoother seeking / segment retries
    const range = req.headers.get("range");
    if (range) {
      requestHeaders.Range = range;
    }

    const upstream = await fetch(targetUrl, {
      signal: controller.signal,
      headers: requestHeaders,
      redirect: "follow",
      cache: "no-store",
    });

    clearTimeout(timeoutId);

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Upstream returned ${upstream.status}` },
        { status: upstream.status, headers: CORS_HEADERS },
      );
    }

    const contentType = upstream.headers.get("content-type") || "";
    const isM3U8 =
      isLikelyManifest ||
      contentType.toLowerCase().includes("mpegurl");

    if (isM3U8) {
      // Use final redirected URL as base so relative segment paths resolve properly
      const baseUrl = upstream.url || targetUrl;
      const text = await upstream.text();

      const body = text
        .split(/\r?\n/)
        .map((line) => rewriteM3U8(line, baseUrl))
        .join("\n");

      return new NextResponse(body, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/vnd.apple.mpegurl; charset=utf-8",
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
          "X-Accel-Buffering": "no",
        },
      });
    }

    // Stream binary segments (TS, M4S, MP4, AAC, KEY) directly without buffering in RAM
    const responseHeaders: Record<string, string> = {
      ...CORS_HEADERS,
      "Content-Type": contentType || "video/MP2T",
      "Cache-Control": "public, max-age=10, s-maxage=10",
      "X-Accel-Buffering": "no",
    };

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) {
      responseHeaders["Content-Length"] = contentLength;
    }

    const contentRange = upstream.headers.get("content-range");
    if (contentRange) {
      responseHeaders["Content-Range"] = contentRange;
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (err) {
    clearTimeout(timeoutId);

    if (err instanceof Error && err.name === "AbortError") {
      return NextResponse.json(
        { error: "Stream request timed out" },
        { status: 504, headers: CORS_HEADERS },
      );
    }

    console.error("[Stream Proxy Error]", err);
    return NextResponse.json(
      {
        error: "Stream fetch failed",
        message: err instanceof Error ? err.message : String(err),
      },
      { status: 502, headers: CORS_HEADERS },
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}
